import { Prisma } from '@prisma/client';
import { prisma } from '../../db/client.js';
import { logger } from '../../observability/logger.js';
import { buildDeterministicCommentary, getAIProvider } from '../ai/ai-provider.js';
import type { CommentaryInput } from '../ai/ai-provider.interface.js';
import { realtimeHub } from '../realtime/hub.js';

const POLL_INTERVAL_MS = 1000;
const MAX_ATTEMPTS = 3;

class CommentaryWorker {
  private timer: NodeJS.Timeout | null = null;
  private processing = false;

  public start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      if (!this.processing) {
        this.processPending().catch((err) => {
          logger.error({ err }, 'Commentary worker tick failed');
        });
      }
    }, POLL_INTERVAL_MS);
    logger.info('Outbox commentary worker started');
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public triggerSoon(): void {
    if (this.processing) return;
    setImmediate(() => {
      this.processPending().catch((err) => {
        logger.error({ err }, 'Commentary worker immediate trigger failed');
      });
    });
  }

  public async processPending(): Promise<void> {
    if (this.processing) return;
    this.processing = true;
    try {
      const events = await prisma.outboxEvent.findMany({
        where: {
          eventType: 'ball.commentary',
          status: 'pending',
          availableAt: { lte: new Date() },
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      });

      for (const evt of events) {
        try {
          await this.processSingleEvent(
            evt.id,
            evt.aggregateId,
            evt.aggregateSeq,
            evt.attempts,
            evt.payload
          );
        } catch (err) {
          logger.error({ err, eventId: evt.id }, 'Failed processing outbox commentary event');
        }
      }
    } finally {
      this.processing = false;
    }
  }

  private async processSingleEvent(
    eventId: string,
    matchId: string,
    ballSeq: bigint,
    attempts: number,
    payload: Prisma.JsonValue
  ): Promise<void> {
    const input = payload as unknown as CommentaryInput;
    const provider = getAIProvider();

    let text: string;
    let source: 'llm' | 'fallback';

    try {
      const res = await provider.generateCommentary(input);
      text = res.text.slice(0, 400);
      source = res.source;
    } catch (err) {
      const nextAttempts = attempts + 1;
      if (nextAttempts < MAX_ATTEMPTS) {
        const backoffMs = Math.min(2000 * nextAttempts, 10000);
        await prisma.outboxEvent.update({
          where: { id: eventId },
          data: {
            attempts: nextAttempts,
            availableAt: new Date(Date.now() + backoffMs),
          },
        });
        logger.warn({ err, matchId, ballSeq: Number(ballSeq), nextAttempts }, 'Commentary generation failed; retrying');
        return;
      }

      // Retry budget exhausted — store explicit deterministic fallback
      text = buildDeterministicCommentary(input).slice(0, 400);
      source = 'fallback';
    }

    const saved = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO commentaries (id, match_id, ball_seq, text, source, status, created_at, updated_at)
        VALUES (gen_random_uuid(), ${matchId}, ${ballSeq}, ${text}, ${source}::"CommentarySource", 'ready'::"CommentaryStatus", NOW(), NOW())
        ON CONFLICT (match_id, ball_seq) DO NOTHING
      `;

      const commentary = await tx.commentary.findUniqueOrThrow({
        where: { matchId_ballSeq: { matchId, ballSeq } },
      });

      await tx.outboxEvent.update({
        where: { id: eventId },
        data: { status: 'delivered' },
      });

      return commentary;
    });

    realtimeHub.publish(matchId, {
      type: 'commentary',
      matchId,
      ballSeq: Number(saved.ballSeq),
      text: saved.text,
      source: saved.source,
      createdAt: saved.createdAt.toISOString(),
    });
  }
}

export const commentaryWorker = new CommentaryWorker();
