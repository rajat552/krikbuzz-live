import { describe, expect, it } from 'vitest';
import {
  buildScoreProjection,
  calculateRunRate,
  formatOvers,
  mapRunsToBucket,
  scorePredictionBucket,
  validateDeliveryOutcome,
} from './scoring.js';

describe('cricket-domain scoring', () => {
  it('formats 47 legal balls as 7.5 overs (BALL-007)', () => {
    expect(formatOvers(0)).toBe('0.0');
    expect(formatOvers(6)).toBe('1.0');
    expect(formatOvers(47)).toBe('7.5');
  });

  it('calculates run rate safely before and after first legal ball', () => {
    expect(calculateRunRate(5, 0)).toBe(0);
    expect(calculateRunRate(27, 20)).toBe(8.1);
  });

  it('validates normal legal delivery (BALL-001)', () => {
    const res = validateDeliveryOutcome({
      batterRuns: 4,
      wideRuns: 0,
      noballRuns: 0,
      byeRuns: 0,
      legbyeRuns: 0,
      isWicket: false,
      wicketType: null,
    });
    expect(res.isLegal).toBe(true);
    expect(res.extras).toBe(0);
    expect(res.totalRuns).toBe(4);
  });

  it('validates wide as illegal delivery (BALL-002)', () => {
    const res = validateDeliveryOutcome({
      batterRuns: 0,
      wideRuns: 1,
      noballRuns: 0,
      byeRuns: 0,
      legbyeRuns: 0,
      isWicket: false,
      wicketType: null,
    });
    expect(res.isLegal).toBe(false);
    expect(res.extras).toBe(1);
    expect(res.totalRuns).toBe(1);
  });

  it('validates no-ball with batter runs as illegal delivery (BALL-003)', () => {
    const res = validateDeliveryOutcome({
      batterRuns: 4,
      wideRuns: 0,
      noballRuns: 1,
      byeRuns: 0,
      legbyeRuns: 0,
      isWicket: false,
      wicketType: null,
    });
    expect(res.isLegal).toBe(false);
    expect(res.extras).toBe(1);
    expect(res.totalRuns).toBe(5);
  });

  it('validates bye and leg-bye as legal deliveries (BALL-004)', () => {
    const bye = validateDeliveryOutcome({
      batterRuns: 0,
      wideRuns: 0,
      noballRuns: 0,
      byeRuns: 2,
      legbyeRuns: 0,
      isWicket: false,
      wicketType: null,
    });
    expect(bye.isLegal).toBe(true);
    expect(bye.extras).toBe(2);
    expect(bye.totalRuns).toBe(2);

    const legbye = validateDeliveryOutcome({
      batterRuns: 0,
      wideRuns: 0,
      noballRuns: 0,
      byeRuns: 0,
      legbyeRuns: 1,
      isWicket: false,
      wicketType: null,
    });
    expect(legbye.isLegal).toBe(true);
    expect(legbye.extras).toBe(1);
  });

  it('enforces dismissal restrictions on no-ball and wide', () => {
    expect(() =>
      validateDeliveryOutcome({
        batterRuns: 0,
        wideRuns: 0,
        noballRuns: 1,
        byeRuns: 0,
        legbyeRuns: 0,
        isWicket: true,
        wicketType: 'bowled',
      })
    ).toThrow();

    const runOutOnNoBall = validateDeliveryOutcome({
      batterRuns: 1,
      wideRuns: 0,
      noballRuns: 1,
      byeRuns: 0,
      legbyeRuns: 0,
      isWicket: true,
      wicketType: 'run_out',
    });
    expect(runOutOnNoBall.isWicket).toBe(true);
    expect(runOutOnNoBall.isLegal).toBe(false);
  });

  it('maps runs to buckets and scores exact/adjacent/non-adjacent (PRED-004..006)', () => {
    expect(mapRunsToBucket(0)).toBe('0-5');
    expect(mapRunsToBucket(5)).toBe('0-5');
    expect(mapRunsToBucket(6)).toBe('6-10');
    expect(mapRunsToBucket(10)).toBe('6-10');
    expect(mapRunsToBucket(11)).toBe('11+');
    expect(mapRunsToBucket(24)).toBe('11+');

    expect(scorePredictionBucket('6-10', '6-10')).toBe(10);
    expect(scorePredictionBucket('0-5', '6-10')).toBe(3);
    expect(scorePredictionBucket('11+', '6-10')).toBe(3);
    expect(scorePredictionBucket('0-5', '11+')).toBe(0);
    expect(scorePredictionBucket('11+', '0-5')).toBe(0);
  });

  it('builds score projection consistently', () => {
    const score = buildScoreProjection(120, 4, 72, 155);
    expect(score).toEqual({
      runs: 120,
      wickets: 4,
      legalBalls: 72,
      overs: '12.0',
      runRate: 10,
      targetRuns: 155,
    });
  });
});
