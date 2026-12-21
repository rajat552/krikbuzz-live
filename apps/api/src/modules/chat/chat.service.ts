import { prisma } from '../../db/client.js';
import {
  NotFoundError,
  RateLimitError,
  UnprocessableEntityError,
} from '../../shared/errors.js';
import { getAIProvider } from '../ai/ai-provider.js';
import { realtimeHub } from '../realtime/hub.js';

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_SECONDS = 10;

export async function postChatMessage(
  matchId: string,
  user: { id: string; name: string },
  text: string
) {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });
  if (!match) {
    throw new NotFoundError('Match not found.');
  }

  // 1. Atomic rolling rate limit using PostgreSQL advisory transaction lock per user
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${user.id}))`;

    const windowStart = new Date(Date.now() - RATE_LIMIT_WINDOW_SECONDS * 1000);
    const count = await tx.chatRateEvent.count({
      where: {
        userId: user.id,
        attemptedAt: { gte: windowStart },
      },
    });

    if (count >= RATE_LIMIT_MAX) {
      throw new RateLimitError(
        'Rate limit exceeded: maximum 5 messages per 10 seconds.',
        'CHAT_RATE_LIMITED'
      );
    }

    await tx.chatRateEvent.create({
      data: { userId: user.id },
    });
  });

  // 2. AI Moderation BEFORE public persistence or WebSocket broadcast (fail-closed -> 503)
  const provider = getAIProvider();
  const moderation = await provider.classifyChat(text);
  if (moderation.flagged) {
    throw new UnprocessableEntityError(
      'Message rejected by moderation policy.',
      'CHAT_MODERATION_REJECTED'
    );
  }

  // 3. Persist approved message
  const saved = await prisma.chatMessage.create({
    data: {
      matchId,
      userId: user.id,
      text,
      moderationStatus: 'approved',
    },
  });

  const message = {
    id: saved.id,
    matchId: saved.matchId,
    userId: saved.userId,
    name: user.name,
    text: saved.text,
    createdAt: saved.createdAt.toISOString(),
  };

  // 4. Broadcast over WebSocket
  realtimeHub.publish(matchId, {
    type: 'chat',
    matchId,
    messageId: saved.id,
    userId: saved.userId,
    name: user.name,
    text: saved.text,
    createdAt: message.createdAt,
  });

  return message;
}

export async function getRecentChatMessages(matchId: string, limit = 50) {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });
  if (!match) {
    throw new NotFoundError('Match not found.');
  }

  const rows = await prisma.chatMessage.findMany({
    where: { matchId, moderationStatus: 'approved' },
    include: { user: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
    take: Math.min(limit, 100),
  });

  return rows.reverse().map((r) => ({
    id: r.id,
    matchId: r.matchId,
    userId: r.userId,
    name: r.user.name,
    text: r.text,
    createdAt: r.createdAt.toISOString(),
  }));
}
