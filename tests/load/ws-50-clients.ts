import WebSocket from 'ws';

const WS_URL = process.env.WS_URL || 'ws://localhost:4000';
const API_URL = process.env.API_URL || 'http://localhost:4000';
const CLIENT_COUNT = 50;
const OBSERVE_BALLS = 5;

async function main() {
  const res = await fetch(`${API_URL}/api/matches/demo`);
  if (!res.ok) {
    throw new Error(`Failed to fetch demo match: ${res.status}`);
  }
  const { match } = (await res.json()) as { match: { lastSeq: number } };
  const startSeq = match.lastSeq;

  console.log(`Starting 50-client WS load test from seq=${startSeq} on ${WS_URL}...`);

  const clientReceipts = new Map<number, Map<number, number>>();
  const firstSeenBySeq = new Map<number, number>();
  const sockets: WebSocket[] = [];

  await Promise.all(
    Array.from({ length: CLIENT_COUNT }, (_, idx) => {
      return new Promise<void>((resolve, reject) => {
        const ws = new WebSocket(`${WS_URL}/ws?matchId=demo&since=${startSeq}`);
        sockets.push(ws);
        const received = new Map<number, number>();
        clientReceipts.set(idx, received);

        ws.on('open', () => resolve());
        ws.on('error', reject);
        ws.on('message', (raw) => {
          const frame = JSON.parse(raw.toString()) as { type: string; seq?: number };
          if (frame.type === 'ball' && typeof frame.seq === 'number' && frame.seq > startSeq) {
            const now = Date.now();
            received.set(frame.seq, now);
            if (!firstSeenBySeq.has(frame.seq)) {
              firstSeenBySeq.set(frame.seq, now);
            }
          }
        });
      });
    })
  );

  console.log(`All ${CLIENT_COUNT} raw WebSocket clients connected. Observing ${OBSERVE_BALLS} balls...`);

  const targetSeq = startSeq + OBSERVE_BALLS;
  const deadline = Date.now() + 30_000;

  while (Date.now() < deadline) {
    let allDone = true;
    for (let i = 0; i < CLIENT_COUNT; i++) {
      const rec = clientReceipts.get(i)!;
      for (let s = startSeq + 1; s <= targetSeq; s++) {
        if (!rec.has(s)) {
          allDone = false;
          break;
        }
      }
      if (!allDone) break;
    }
    if (allDone) break;
    await new Promise((r) => setTimeout(r, 100));
  }

  for (const ws of sockets) {
    ws.close();
  }

  const spreads: number[] = [];
  let missingCount = 0;

  for (let s = startSeq + 1; s <= targetSeq; s++) {
    const t0 = firstSeenBySeq.get(s);
    if (!t0) {
      missingCount += CLIENT_COUNT;
      continue;
    }
    for (let i = 0; i < CLIENT_COUNT; i++) {
      const t = clientReceipts.get(i)!.get(s);
      if (!t) {
        missingCount += 1;
      } else {
        spreads.push(t - t0);
      }
    }
  }

  spreads.sort((a, b) => a - b);
  const maxSpread = spreads[spreads.length - 1] ?? -1;
  const p95 = spreads[Math.floor(spreads.length * 0.95)] ?? -1;

  console.log(
    JSON.stringify(
      {
        clients: CLIENT_COUNT,
        observedBalls: OBSERVE_BALLS,
        totalDeliveries: spreads.length,
        missingDeliveries: missingCount,
        p95SpreadMs: p95,
        maxSpreadMs: maxSpread,
        underOneSecond: missingCount === 0 && maxSpread < 1000,
      },
      null,
      2
    )
  );

  if (missingCount > 0 || maxSpread >= 1000) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
