import type { PredictionBucket, ScoreProjection } from '@krikbuzz/contracts';

export type WicketType =
  | 'bowled'
  | 'caught'
  | 'lbw'
  | 'run_out'
  | 'stumped'
  | 'hit_wicket';

export interface DeliveryOutcomeInput {
  batterRuns: number;
  wideRuns: number;
  noballRuns: number;
  byeRuns: number;
  legbyeRuns: number;
  isWicket: boolean;
  wicketType: WicketType | null;
}

export interface ValidatedDeliveryOutcome extends DeliveryOutcomeInput {
  extras: number;
  totalRuns: number;
  isLegal: boolean;
}

const BUCKET_ORDER: readonly PredictionBucket[] = ['0-5', '6-10', '11+'] as const;

/**
 * Formats legal ball count into standard cricket overs notation (e.g. 47 -> "7.5").
 */
export function formatOvers(legalBalls: number): string {
  if (!Number.isInteger(legalBalls) || legalBalls < 0) {
    throw new Error(`Invalid legalBalls: ${legalBalls}`);
  }
  const completedOvers = Math.floor(legalBalls / 6);
  const ballsInCurrentOver = legalBalls % 6;
  return `${completedOvers}.${ballsInCurrentOver}`;
}

/**
 * Computes integer-safe run rate rounded to 2 decimal places. Returns 0 before first legal ball.
 */
export function calculateRunRate(totalRuns: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return Number(((totalRuns * 6) / legalBalls).toFixed(2));
}

export function buildScoreProjection(
  runs: number,
  wickets: number,
  legalBalls: number,
  targetRuns: number | null = null
): ScoreProjection {
  return {
    runs,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate: calculateRunRate(runs, legalBalls),
    targetRuns,
  };
}

/**
 * Validates cricket delivery invariants:
 * - No negative run counts
 * - Wide and no-ball cannot occur together
 * - Wides and no-balls are illegal deliveries (do not advance legal_ball_count)
 * - Byes/leg-byes on legal deliveries advance legal_ball_count
 * - Dismissal restrictions on wides and no-balls
 */
export function validateDeliveryOutcome(input: DeliveryOutcomeInput): ValidatedDeliveryOutcome {
  const fields = [
    input.batterRuns,
    input.wideRuns,
    input.noballRuns,
    input.byeRuns,
    input.legbyeRuns,
  ];
  for (const val of fields) {
    if (!Number.isInteger(val) || val < 0) {
      throw new Error('All run fields must be non-negative integers.');
    }
  }

  if (input.wideRuns > 0 && input.noballRuns > 0) {
    throw new Error('A delivery cannot be both a wide and a no-ball.');
  }

  if (input.wideRuns > 0 && input.batterRuns > 0) {
    throw new Error('Batter runs cannot be scored off a wide.');
  }

  if (input.isWicket) {
    if (!input.wicketType) {
      throw new Error('wicketType is required when isWicket is true.');
    }
    if (input.noballRuns > 0 && input.wicketType !== 'run_out') {
      throw new Error(`Wicket type ${input.wicketType} cannot occur on a no-ball.`);
    }
    if (
      input.wideRuns > 0 &&
      input.wicketType !== 'run_out' &&
      input.wicketType !== 'stumped' &&
      input.wicketType !== 'hit_wicket'
    ) {
      throw new Error(`Wicket type ${input.wicketType} cannot occur on a wide.`);
    }
  } else if (input.wicketType !== null) {
    throw new Error('wicketType must be null when isWicket is false.');
  }

  const extras =
    input.wideRuns + input.noballRuns + input.byeRuns + input.legbyeRuns;
  const totalRuns = input.batterRuns + extras;
  const isLegal = input.wideRuns === 0 && input.noballRuns === 0;

  return {
    ...input,
    extras,
    totalRuns,
    isLegal,
  };
}

/**
 * Maps total runs in an over (including extras) to the competition prediction bucket.
 */
export function mapRunsToBucket(runs: number): PredictionBucket {
  if (!Number.isInteger(runs) || runs < 0) {
    throw new Error(`Invalid over runs: ${runs}`);
  }
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

/**
 * Awards 10 points for exact bucket, 3 for immediately adjacent bucket, 0 otherwise.
 */
export function scorePredictionBucket(
  predicted: PredictionBucket,
  actual: PredictionBucket
): number {
  const predictedIndex = BUCKET_ORDER.indexOf(predicted);
  const actualIndex = BUCKET_ORDER.indexOf(actual);
  if (predictedIndex === -1 || actualIndex === -1) {
    throw new Error('Invalid prediction bucket.');
  }
  const distance = Math.abs(predictedIndex - actualIndex);
  if (distance === 0) return 10;
  if (distance === 1) return 3;
  return 0;
}

/**
 * Determines 1-based over number and delivery state from legal balls completed.
 * When legalBalls == 0, current over is 1. When legalBalls == 6, current over transitions to 2.
 */
export function getCurrentOverNumber(legalBallsCompleted: number, maxOvers: number): number {
  const over = Math.floor(legalBallsCompleted / 6) + 1;
  return Math.min(over, maxOvers);
}
