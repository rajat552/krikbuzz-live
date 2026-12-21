import type { IncomingMessage } from 'node:http';
import type { Server as HttpServer } from 'node:http';
import { URL } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import type { BallFrame, WsFrame } from '@krikbuzz/contracts';
import { env } from '../../config/env.js';
import { prisma } from '../../db/client.js';
import { logger } from '../../observability/logger.js';
import { serializeBallFrame } from '../matches/ball-serializer.js';

const MAX_PAYLOAD_BYTES = 64 * 1024;
const MAX_CLIENT_QUEUE = 500;
const HEARTBEAT_INTERVAL_MS = 30_000;

interface ClientState {
  ws: WebSocket;
  matchId: string;
  mode: 'REPLAYING' | 'LIVE';
  buffer: BallFrame[];
  lastSentSeq: number;
  isAlive: boolean;
  sendQueue: string[];
  flushing: boolean;
}

class RealtimeHub {
  private wss: WebSocketServer | null = null;
  private rooms = new Map<string, Set<ClientState>>();
  private heartbeatTimer: NodeJS.Timeout | null = null;

  public attach(server: HttpServer): void {
    if (this.wss) return;

    this.wss = new WebSocketServer({
      noServer: true,
      maxPayload: MAX_PAYLOAD_BYTES,
    });

    server.on('upgrade', (req, socket, head) => {
      this.handleUpgrade(req, socket, head).catch((err) => {
        logger.error({ err }, 'WebSocket upgrade error');
        socket.destroy();
      });
    });

    this.heartbeatTimer = setInterval(() => {
      for (const clients of this.rooms.values()) {
        for (const client of clients) {
          if (!client.isAlive) {
            client.ws.terminate();
            this.removeClient(client);
            continue;
          }
          client.isAlive = false;
          if (client.ws.readyState === WebSocket.OPEN) {
            client.ws.ping();
          }
        }
      }
    }, HEARTBEAT_INTERVAL_MS);

    logger.info('Raw WebSocket hub attached at /ws');
  }

  public close(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.wss) {
      for (const clients of this.rooms.values()) {
        for (const client of clients) {
          client.ws.close(1001, 'Server shutting down');
        }
      }
      this.rooms.clear();
      this.wss.close();
      this.wss = null;
    }
  }

  public getStats(): { totalConnections: number; rooms: Record<string, number> } {
    const rooms: Record<string, number> = {};
    let totalConnections = 0;
    for (const [matchId, set] of this.rooms.entries()) {
      rooms[matchId] = set.size;
      totalConnections += set.size;
    }
    return { totalConnections, rooms };
  }

  public publish(matchId: string, frame: WsFrame): void {
    const clients = this.rooms.get(matchId);
    if (!clients || clients.size === 0) return;

    const payload = JSON.stringify(frame);

    for (const client of clients) {
      if (client.ws.readyState !== WebSocket.OPEN) continue;

      if (frame.type === 'ball') {
        if (client.mode === 'REPLAYING') {
          if (client.buffer.length < MAX_CLIENT_QUEUE) {
            client.buffer.push(frame);
          } else {
            client.ws.close(1008, 'Replay buffer overflow');
            this.removeClient(client);
          }
          continue;
        }
        if (frame.seq <= client.lastSentSeq) {
          continue;
        }
        client.lastSentSeq = frame.seq;
      }

      this.enqueuePayload(client, payload);
    }
  }

  private isOriginAllowed(origin: string | undefined): boolean {
    if (!origin) return true; // Non-browser WS clients (Node, CLI, load harness)
    const allowed = new Set(
      [
        ...env.APP_ORIGIN.split(',').map((s) => s.trim()),
        ...env.FRONTEND_ORIGIN.split(',').map((s) => s.trim()),
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        ...(env.NODE_ENV !== 'production'
          ? ['http://localhost:3100', 'http://127.0.0.1:3100']
          : []),
      ].filter(Boolean)
    );
    return allowed.has(origin);
  }

  private async handleUpgrade(
    req: IncomingMessage,
    socket: import('node:stream').Duplex,
    head: Buffer
  ): Promise<void> {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    if (url.pathname !== '/ws') {
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
      return;
    }

    if (!this.isOriginAllowed(req.headers.origin)) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    const matchId = url.searchParams.get('matchId')?.trim() || '';
    const sinceRaw = url.searchParams.get('since') ?? '0';

    if (!matchId || matchId.length > 64) {
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      socket.destroy();
      return;
    }

    if (!/^\d+$/.test(sinceRaw)) {
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      socket.destroy();
      return;
    }

    const sinceNum = Number(sinceRaw);
    if (!Number.isSafeInteger(sinceNum) || sinceNum < 0) {
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      socket.destroy();
      return;
    }

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { id: true },
    });
    if (!match) {
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
      return;
    }

    this.wss!.handleUpgrade(req, socket, head, (ws) => {
      this.onConnection(ws, matchId, sinceNum).catch((err) => {
        logger.error({ err, matchId, sinceNum }, 'WebSocket connection setup failed');
        ws.close(1011, 'Replay failed');
      });
    });
  }

  private async onConnection(ws: WebSocket, matchId: string, since: number): Promise<void> {
    const client: ClientState = {
      ws,
      matchId,
      mode: 'REPLAYING',
      buffer: [],
      lastSentSeq: since,
      isAlive: true,
      sendQueue: [],
      flushing: false,
    };

    if (!this.rooms.has(matchId)) {
      this.rooms.set(matchId, new Set());
    }
    this.rooms.get(matchId)!.add(client);

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('close', () => {
      this.removeClient(client);
    });

    ws.on('error', () => {
      this.removeClient(client);
    });

    // Reject arbitrary incoming WS commands; mutations go over REST
    ws.on('message', () => {
      this.enqueuePayload(
        client,
        JSON.stringify({
          type: 'error',
          code: 'READ_ONLY_SOCKET',
          message: 'WebSocket connection is read-only. Use REST endpoints for actions.',
        })
      );
    });

    // Step 1: Read persisted high-water mark H AFTER registering socket in REPLAYING mode
    const matchSnapshot = await prisma.match.findUnique({
      where: { id: matchId },
      select: { lastSeq: true },
    });
    const highWaterMark = matchSnapshot ? Number(matchSnapshot.lastSeq) : 0;

    // Step 2: Query all persisted balls where since < seq <= H
    if (highWaterMark > since) {
      const missedBalls = await prisma.ball.findMany({
        where: {
          matchId,
          seq: {
            gt: BigInt(since),
            lte: BigInt(highWaterMark),
          },
        },
        orderBy: { seq: 'asc' },
      });

      for (const ball of missedBalls) {
        if (ws.readyState !== WebSocket.OPEN) {
          this.removeClient(client);
          return;
        }
        const frame = serializeBallFrame(ball);
        if (frame.seq > client.lastSentSeq) {
          client.lastSentSeq = frame.seq;
          this.enqueuePayload(client, JSON.stringify(frame));
        }
      }
    }

    // Step 3: Deduplicate and flush any live balls buffered during replay
    const remaining = client.buffer
      .filter((f) => f.seq > highWaterMark && f.seq > client.lastSentSeq)
      .sort((a, b) => a.seq - b.seq);

    client.buffer = [];
    for (const frame of remaining) {
      if (frame.seq > client.lastSentSeq) {
        client.lastSentSeq = frame.seq;
        this.enqueuePayload(client, JSON.stringify(frame));
      }
    }

    // Step 4: Switch to LIVE mode
    client.mode = 'LIVE';
  }

  private enqueuePayload(client: ClientState, payload: string): void {
    if (client.sendQueue.length >= MAX_CLIENT_QUEUE) {
      client.ws.close(1008, 'Client too slow');
      this.removeClient(client);
      return;
    }
    client.sendQueue.push(payload);
    if (!client.flushing) {
      this.flushQueue(client);
    }
  }

  private flushQueue(client: ClientState): void {
    if (client.ws.readyState !== WebSocket.OPEN) {
      client.flushing = false;
      return;
    }
    const next = client.sendQueue.shift();
    if (!next) {
      client.flushing = false;
      return;
    }
    client.flushing = true;
    client.ws.send(next, (err) => {
      if (err) {
        this.removeClient(client);
        return;
      }
      this.flushQueue(client);
    });
  }

  private removeClient(client: ClientState): void {
    const room = this.rooms.get(client.matchId);
    if (room) {
      room.delete(client);
      if (room.size === 0) {
        this.rooms.delete(client.matchId);
      }
    }
  }
}

export const realtimeHub = new RealtimeHub();
