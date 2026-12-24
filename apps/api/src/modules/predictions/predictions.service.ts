import type { LeaderboardItem, PredictionBucket, PredictionRequest } from '@krikbuzz/contracts';
import { mapRunsToBucket, scorePredictionBucket } from '@krikbuzz/cricket-domain';
import { PredictionBucket as PrismaBucket, Prisma } from '@prisma/client';
import { prisma } from '../../db/client.js';
import {
  ConflictError,
  NotFoundError,
  UnprocessableEntityError,
} from '../../shared/errors.js';
import { realtimeHub } from '../realtime/hub.js';

export function toPrismaBucket(bucket: PredictionBucket): PrismaBucket {
  switch (bucket) {
    case '0-5':
      return PrismaBucket.BUCKET_0_5;
    case '6-10':
      return PrismaBucket.BUCKET_6_10;
    case '11+':
      return PrismaBucket.BUCKET_11_P;
  }
}

export function fromPrismaBucket(bucket: PrismaBucket): PredictionBucket {
  switch (bucket) {
    case PrismaBucket.BUCKET_0_5:
      return '0-5';
    case PrismaBucket.BUCKET_6_10:
      return '6-10';
    case PrismaBucket.BUCKET_11_P:
      return '11+';
  }
}

export async function submitPrediction(
  matchId: string,
  userId: string,
  input: PredictionRequest
) {
  return prisma.$transaction(async (tx) => {
    const match = await tx.match.findUnique({
      where: { id: matchId },
      select: {
        id: true,
        currentCycleNo: true,
        currentInningsNo: true,
        formatOvers: true,
      },
    });
    if (!match) {
      throw new NotFoundError('Match not found.');
    }

    if (input.innings !== match.currentInningsNo) {
      throw new UnprocessableEntityError(
        `Predictions are only accepted for the current innings (${match.currentInningsNo}).`,
        'INVALID_INNINGS'
      );
    }

    if (input.over > match.formatOvers) {
      throw new UnprocessableEntityError(
        `Over ${input.over} exceeds match format (${match.formatOvers} overs).`,
        'INVALID_OVER'
      );
    }

    // Lock the prediction_windows row for update so it serializes with first-ball lock
    const windows = await tx.$queryRaw<
      Array<{ id: string; status: string }>
    >`SELECT id, status::text FROM prediction_windows
      WHERE match_id = ${matchId}
        AND cycle_no = ${match.currentCycleNo}
        AND innings_no = ${input.innings}
        AND over_no = ${input.over}
      FOR UPDATE`;

    const win = windows[0];
    if (!win) {
      throw new UnprocessableEntityError(
        `Prediction window for innings ${input.innings} over ${input.over} is not open yet.`,
        'WINDOW_NOT_OPEN'
      );
    }

    if (win.status !== 'open') {
      throw new ConflictError(
        `Predictions for over ${input.over} are ${win.status}.`,
        'PREDICTION_LOCKED'
      );
    }

    try {
      const created = await tx.prediction.create({
        data: {
          windowId: win.id,
          matchId,
          cycleNo: match.currentCycleNo,
          inningsNo: input.innings,
          overNo: input.over,
          userId,
          bucket: toPrismaBucket(input.bucket),
          pointsAwarded: 0,
          status: 'submitted',
        },
      });

      return {
        id: created.id,
        matchId: created.matchId,
        cycle: created.cycleNo,
        innings: created.inningsNo,
        over: created.overNo,
        bucket: fromPrismaBucket(created.bucket),
        pointsAwarded: created.pointsAwarded,
        status: created.status,
        createdAt: created.createdAt.toISOString(),
      };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictError(
          `You have already submitted a prediction for over ${input.over}.`,
          'DUPLICATE_PREDICTION'
        );
      }
      throw err;
    }
  });
}

export async function settlePredictionWindowInTx(
  tx: Prisma.TransactionClient,
  matchId: string,
  cycleNo: number,
  inningsNo: number,
  overNo: number
): Promise<boolean> {
  const windows = await tx.$queryRaw<
    Array<{ id: string; status: string }>
  >`SELECT id, status::text FROM prediction_windows
    WHERE match_id = ${matchId}
      AND cycle_no = ${cycleNo}
      AND innings_no = ${inningsNo}
      AND over_no = ${overNo}
    FOR UPDATE`;

  const win = windows[0];
  if (!win || win.status === 'settled' || win.status === 'cancelled') {
    return false;
  }

  const agg = await tx.ball.aggregate({
    where: { matchId, cycleNo, inningsNo, overNo },
    _sum: { totalRuns: true },
    _count: { id: true },
  });

  if (agg._count.id === 0) {
    // Over never started — cancel window and predictions
    await tx.predictionWindow.update({
      where: { id: win.id },
      data: { status: 'cancelled', settledAt: new Date() },
    });
    await tx.prediction.updateMany({
      where: { windowId: win.id, status: 'submitted' },
      data: { status: 'cancelled', settledAt: new Date() },
    });
    return true;
  }

  const actualRuns = agg._sum.totalRuns ?? 0;
  const actualBucket = mapRunsToBucket(actualRuns);
  const now = new Date();

  await tx.predictionWindow.update({
    where: { id: win.id },
    data: {
      status: 'settled',
      settledAt: now,
      actualRuns,
      actualBucket: toPrismaBucket(actualBucket),
    },
  });

  const pendingPredictions = await tx.prediction.findMany({
    where: { windowId: win.id, status: 'submitted' },
  });

  for (const pred of pendingPredictions) {
    const predictedBucket = fromPrismaBucket(pred.bucket);
    const points = scorePredictionBucket(predictedBucket, actualBucket);
    await tx.prediction.update({
      where: { id: pred.id },
      data: {
        pointsAwarded: points,
        status: 'scored',
        settledAt: now,
      },
    });
  }

  return true;
}

export async function getLeaderboard(
  matchId: string,
  cycleNo?: number
): Promise<{ cycle: number; leaderboard: LeaderboardItem[] }> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true, currentCycleNo: true },
  });
  if (!match) {
    throw new NotFoundError('Match not found.');
  }

  const targetCycle = cycleNo ?? match.currentCycleNo;

  const rows = await prisma.$queryRaw<
    Array<{
      user_id: string;
      name: string;
      points: bigint;
      exact_count: bigint;
    }>
  >`SELECT u.id AS user_id,
           u.name,
           COALESCE(SUM(p.points_awarded), 0)::bigint AS points,
           COALESCE(SUM(CASE WHEN p.points_awarded = 10 THEN 1 ELSE 0 END), 0)::bigint AS exact_count
    FROM predictions p
    JOIN users u ON u.id = p.user_id
    WHERE p.match_id = ${matchId}
      AND p.cycle_no = ${targetCycle}
      AND p.status = 'scored'
    GROUP BY u.id, u.name
    ORDER BY points DESC, exact_count DESC, u.name ASC, u.id ASC
    LIMIT 50`;

  const leaderboard: LeaderboardItem[] = rows.map((row, idx) => ({
    rank: idx + 1,
    userId: row.user_id,
    name: row.name,
    points: Number(row.points),
    exactCount: Number(row.exact_count),
  }));

  return { cycle: targetCycle, leaderboard };
}

export async function getOverallLeaderboard(
  matchId: string
): Promise<{ leaderboard: LeaderboardItem[] }> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });
  if (!match) {
    throw new NotFoundError('Match not found.');
  }

  const rows = await prisma.$queryRaw<
    Array<{
      user_id: string;
      name: string;
      points: bigint;
      exact_count: bigint;
    }>
  >`SELECT u.id AS user_id,
           u.name,
           COALESCE(SUM(p.points_awarded), 0)::bigint AS points,
           COALESCE(SUM(CASE WHEN p.points_awarded = 10 THEN 1 ELSE 0 END), 0)::bigint AS exact_count
    FROM predictions p
    JOIN users u ON u.id = p.user_id
    WHERE p.match_id = ${matchId}
      AND p.status = 'scored'
    GROUP BY u.id, u.name
    ORDER BY points DESC, exact_count DESC, u.name ASC, u.id ASC
    LIMIT 50`;

  const leaderboard: LeaderboardItem[] = rows.map((row, idx) => ({
    rank: idx + 1,
    userId: row.user_id,
    name: row.name,
    points: Number(row.points),
    exactCount: Number(row.exact_count),
  }));

  return { leaderboard };
}

export async function broadcastLeaderboard(matchId: string, cycle: number, innings: number) {
  const { leaderboard } = await getLeaderboard(matchId, cycle);
  realtimeHub.publish(matchId, {
    type: 'leaderboard',
    matchId,
    cycle,
    innings,
    items: leaderboard,
  });
}

export async function getMatchPredictionState(matchId: string, userId?: string) {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { currentCycleNo: true, currentInningsNo: true },
  });
  if (!match) {
    throw new NotFoundError('Match not found.');
  }

  const windows = await prisma.predictionWindow.findMany({
    where: {
      matchId,
      cycleNo: match.currentCycleNo,
      inningsNo: match.currentInningsNo,
    },
    orderBy: { overNo: 'desc' },
    take: 5,
  });

  const recentSettled = await prisma.predictionWindow.findMany({
    where: {
      matchId,
      cycleNo: match.currentCycleNo,
      inningsNo: match.currentInningsNo,
      status: 'settled',
    },
    orderBy: { overNo: 'desc' },
    take: 5,
  });

  const userPredictions = userId
    ? await prisma.prediction.findMany({
        where: {
          matchId,
          cycleNo: match.currentCycleNo,
          inningsNo: match.currentInningsNo,
          userId,
        },
        orderBy: { overNo: 'desc' },
        take: 10,
      })
    : [];

  return {
    cycle: match.currentCycleNo,
    innings: match.currentInningsNo,
    windows: windows.map((w) => ({
      id: w.id,
      over: w.overNo,
      status: w.status,
      actualRuns: w.actualRuns,
      actualBucket: w.actualBucket ? fromPrismaBucket(w.actualBucket) : null,
    })),
    recentSettled: recentSettled.map((w) => ({
      over: w.overNo,
      actualRuns: w.actualRuns ?? 0,
      actualBucket: w.actualBucket ? fromPrismaBucket(w.actualBucket) : null,
    })),
    myPredictions: userPredictions.map((p) => ({
      id: p.id,
      over: p.overNo,
      bucket: fromPrismaBucket(p.bucket),
      pointsAwarded: p.pointsAwarded,
      status: p.status,
    })),
  };
}
