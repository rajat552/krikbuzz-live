import { describe, expect, it } from 'vitest';
import type { BallFrame } from '@krikbuzz/contracts';
import type { MatchSummary } from './api-client';
import {
  buildPinnedSnapshot,
  deriveMatchStatusLabel,
  detectPinCapabilities,
  formatBallHighlight,
  hasMeaningfulScore,
  shouldUpdatePinnedSeq,
} from './pip-capabilities';

const SAMPLE_MATCH: MatchSummary = {
  id: 'demo',
  name: 'Mumbai Mavericks vs Bengaluru Strikers',
  formatOvers: 20,
  status: 'live',
  currentCycle: 101,
  currentInnings: 1,
  lastSeq: 42,
  teams: [],
  battingTeam: { id: 't1', teamCode: 'MUM', name: 'Mumbai Mavericks', shortName: 'MUM', color: '#8B1E24' },
  bowlingTeam: { id: 't2', teamCode: 'BLR', name: 'Bengaluru Strikers', shortName: 'BLR', color: '#1F1B1A' },
  score: {
    runs: 88,
    wickets: 2,
    legalBalls: 54,
    overs: '9.0',
    runRate: 9.78,
    targetRuns: null,
  },
};

function makeBall(overrides: Partial<BallFrame> = {}): BallFrame {
  return {
    type: 'ball',
    matchId: 'demo',
    seq: 43,
    cycle: 101,
    innings: 1,
    over: 10,
    delivery: 1,
    legalBallNo: 1,
    batter: 'R. Sharma',
    nonStriker: 'I. Kishan',
    bowler: 'M. Siraj',
    batterRuns: 1,
    wideRuns: 0,
    noballRuns: 0,
    byeRuns: 0,
    legbyeRuns: 0,
    extras: 0,
    totalRuns: 1,
    isLegal: true,
    isWicket: false,
    wicketType: null,
    dismissedBatter: null,
    createdAt: '2026-12-25T17:00:00.000Z',
    score: {
      runs: 89,
      wickets: 2,
      legalBalls: 55,
      overs: '9.1',
      runRate: 9.71,
      targetRuns: null,
    },
    ...overrides,
  };
}

describe('pip-capabilities', () => {
  it('detects Document PiP on supported desktop browsers', () => {
    const fakeWin = {
      isSecureContext: true,
      documentPictureInPicture: { requestWindow: () => Promise.resolve({}) },
    };
    const fakeDoc = {
      pictureInPictureEnabled: false,
      createElement: () => ({}),
    } as unknown as Document;

    const caps = detectPinCapabilities(fakeWin, fakeDoc);
    expect(caps.documentPiP).toBe(true);
    expect(caps.preferredMode).toBe('document-pip');
  });

  it('detects Video PiP when Document PiP is absent (e.g., Chrome Android)', () => {
    const fakeWin = { isSecureContext: true };
    const fakeDoc = {
      pictureInPictureEnabled: true,
      createElement: (tag: string) =>
        tag === 'video'
          ? { requestPictureInPicture: () => Promise.resolve({}) }
          : { captureStream: () => ({}) },
    } as unknown as Document;

    const caps = detectPinCapabilities(fakeWin, fakeDoc);
    expect(caps.documentPiP).toBe(false);
    expect(caps.videoPiP).toBe(true);
    expect(caps.preferredMode).toBe('video-pip');
  });

  it('falls back to in-app mode when no PiP API is available', () => {
    const fakeWin = { isSecureContext: true };
    const fakeDoc = {
      pictureInPictureEnabled: false,
      createElement: () => ({}),
    } as unknown as Document;

    const caps = detectPinCapabilities(fakeWin, fakeDoc);
    expect(caps.documentPiP).toBe(false);
    expect(caps.videoPiP).toBe(false);
    expect(caps.preferredMode).toBe('in-app');
  });

  it('enforces monotonic sequence updates and rejects older sequences', () => {
    expect(shouldUpdatePinnedSeq(42, 43)).toBe(true);
    expect(shouldUpdatePinnedSeq(42, 42)).toBe(true);
    expect(shouldUpdatePinnedSeq(42, 41)).toBe(false);
    expect(shouldUpdatePinnedSeq(42, -1)).toBe(false);
  });

  it('checks meaningful score before allowing pin', () => {
    expect(hasMeaningfulScore(SAMPLE_MATCH)).toBe(true);
    expect(
      hasMeaningfulScore({
        lastSeq: 0,
        score: { runs: 0, wickets: 0, legalBalls: 0, overs: '0.0', runRate: 0, targetRuns: null },
      })
    ).toBe(false);
  });

  it('formats boundary, wicket, and extra ball events accurately', () => {
    expect(formatBallHighlight(makeBall({ batterRuns: 6, totalRuns: 6 }))).toEqual({
      text: '9.1 · SIX! R. Sharma off M. Siraj',
      tone: 'boundary',
    });
    expect(
      formatBallHighlight(makeBall({ isWicket: true, wicketType: 'caught', totalRuns: 0 }))
    ).toEqual({
      text: '9.1 · WICKET (caught) · R. Sharma',
      tone: 'wicket',
    });
    expect(
      formatBallHighlight(makeBall({ isLegal: false, legalBallNo: null, wideRuns: 1, totalRuns: 1 }))
    ).toEqual({
      text: '9.1* · Wide (+1) · M. Siraj',
      tone: 'extra',
    });
  });

  it('derives innings break and completed match status correctly', () => {
    expect(
      deriveMatchStatusLabel(
        SAMPLE_MATCH,
        { ...SAMPLE_MATCH.score, legalBalls: 120, overs: '20.0' },
        1
      )
    ).toBe('INNINGS BREAK');
    expect(
      deriveMatchStatusLabel(
        SAMPLE_MATCH,
        { ...SAMPLE_MATCH.score, runs: 190, targetRuns: 190 },
        2
      )
    ).toBe('COMPLETED');
  });

  it('builds a synchronized snapshot from match and latest ball', () => {
    const snap = buildPinnedSnapshot({
      match: SAMPLE_MATCH,
      latestBall: makeBall({ batterRuns: 4, totalRuns: 4 }),
      seq: 43,
    });
    expect(snap.matchId).toBe('demo');
    expect(snap.seq).toBe(43);
    expect(snap.lastBallTone).toBe('boundary');
    expect(snap.battingTeamShort).toBe('MUM');
  });
});
