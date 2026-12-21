import type { BallFrame } from '@krikbuzz/contracts';
import { buildScoreProjection } from '@krikbuzz/cricket-domain';
import type { Ball } from '@prisma/client';

export function serializeBallFrame(ball: Ball): BallFrame {
  return {
    type: 'ball',
    seq: Number(ball.seq),
    matchId: ball.matchId,
    cycle: ball.cycleNo,
    innings: ball.inningsNo,
    over: ball.overNo,
    delivery: ball.deliveryAttemptNo,
    legalBallNo: ball.legalBallNo,
    batter: ball.strikerName,
    nonStriker: ball.nonStrikerName,
    bowler: ball.bowlerName,
    batterRuns: ball.batterRuns,
    wideRuns: ball.wideRuns,
    noballRuns: ball.noballRuns,
    byeRuns: ball.byeRuns,
    legbyeRuns: ball.legbyeRuns,
    extras: ball.extras,
    totalRuns: ball.totalRuns,
    isLegal: ball.isLegal,
    isWicket: ball.isWicket,
    wicketType: ball.wicketType,
    dismissedBatter: ball.dismissedBatterName,
    createdAt: ball.createdAt.toISOString(),
    score: buildScoreProjection(
      ball.scoreRuns,
      ball.scoreWickets,
      ball.scoreLegalBalls,
      ball.scoreTargetRuns
    ),
  };
}
