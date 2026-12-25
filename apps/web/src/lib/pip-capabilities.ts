import type { BallFrame, ScoreProjection } from '@krikbuzz/contracts';
import type { MatchSummary } from './api-client';

export type PinMode = 'document-pip' | 'video-pip' | 'in-app';

export type PinConnectionStatus = 'live' | 'reconnecting' | 'connecting' | 'stale' | 'offline';

export interface PinCapabilities {
  documentPiP: boolean;
  videoPiP: boolean;
  safariWebkitPiP: boolean;
  isSecureContext: boolean;
  preferredMode: PinMode;
}

export interface PinnedScoreSnapshot {
  matchId: string;
  matchName: string;
  battingTeamName: string;
  battingTeamShort: string;
  battingTeamColor: string;
  bowlingTeamName: string;
  bowlingTeamShort: string;
  bowlingTeamColor: string;
  cycle: number;
  innings: number;
  statusLabel: 'LIVE' | 'INNINGS BREAK' | 'COMPLETED';
  score: ScoreProjection;
  seq: number;
  lastBallText: string | null;
  lastBallTone: 'normal' | 'boundary' | 'wicket' | 'extra';
  connStatus: PinConnectionStatus;
  updatedAt: number;
}

export function detectPinCapabilities(
  win: Pick<Window, 'isSecureContext'> & Record<string, unknown> | undefined = typeof window !== 'undefined'
    ? (window as unknown as Pick<Window, 'isSecureContext'> & Record<string, unknown>)
    : undefined,
  doc: (Document & { pictureInPictureEnabled?: boolean }) | undefined = typeof document !== 'undefined'
    ? document
    : undefined
): PinCapabilities {
  if (!win || !doc) {
    return {
      documentPiP: false,
      videoPiP: false,
      safariWebkitPiP: false,
      isSecureContext: false,
      preferredMode: 'in-app',
    };
  }

  const isSecureContext = Boolean(win.isSecureContext);
  const docPiPObj = win.documentPictureInPicture as { requestWindow?: unknown } | undefined;
  const documentPiP = Boolean(docPiPObj && typeof docPiPObj.requestWindow === 'function');

  let videoPiP = false;
  let safariWebkitPiP = false;
  try {
    const testVideo = doc.createElement('video') as HTMLVideoElement & {
      webkitSupportsPresentationMode?: (mode: string) => boolean;
      webkitSetPresentationMode?: (mode: string) => void;
    };
    const testCanvas = doc.createElement('canvas') as HTMLCanvasElement & {
      captureStream?: (fps?: number) => MediaStream;
    };
    const canCapture = typeof testCanvas.captureStream === 'function';
    const hasStdVideoPiP =
      Boolean(doc.pictureInPictureEnabled) && typeof testVideo.requestPictureInPicture === 'function';
    const hasWebkitPiP =
      typeof testVideo.webkitSupportsPresentationMode === 'function' &&
      testVideo.webkitSupportsPresentationMode('picture-in-picture') &&
      typeof testVideo.webkitSetPresentationMode === 'function';

    videoPiP = canCapture && hasStdVideoPiP;
    safariWebkitPiP = canCapture && !hasStdVideoPiP && hasWebkitPiP;
  } catch {
    videoPiP = false;
    safariWebkitPiP = false;
  }

  const preferredMode: PinMode = documentPiP
    ? 'document-pip'
    : videoPiP || safariWebkitPiP
      ? 'video-pip'
      : 'in-app';

  return {
    documentPiP,
    videoPiP,
    safariWebkitPiP,
    isSecureContext,
    preferredMode,
  };
}

/**
 * Prevents older or duplicate sequence updates from overwriting newer live score state.
 */
export function shouldUpdatePinnedSeq(currentSeq: number, incomingSeq: number): boolean {
  if (!Number.isFinite(incomingSeq) || incomingSeq < 0) return false;
  return incomingSeq >= currentSeq;
}

export function hasMeaningfulScore(match: Pick<MatchSummary, 'lastSeq' | 'score'> | null | undefined): boolean {
  if (!match) return false;
  return match.lastSeq > 0 || match.score.legalBalls > 0 || match.score.runs > 0;
}

export function formatBallHighlight(ball: BallFrame | null | undefined): {
  text: string | null;
  tone: 'normal' | 'boundary' | 'wicket' | 'extra';
} {
  if (!ball) return { text: null, tone: 'normal' };
  const overLabel = ball.legalBallNo
    ? `${ball.over - 1}.${ball.legalBallNo}`
    : `${ball.over - 1}.${ball.delivery}*`;

  if (ball.isWicket) {
    const typeLabel = ball.wicketType ? ball.wicketType.replace(/_/g, ' ') : 'out';
    return {
      text: `${overLabel} · WICKET (${typeLabel}) · ${ball.batter}`,
      tone: 'wicket',
    };
  }
  if (ball.batterRuns === 6) {
    return {
      text: `${overLabel} · SIX! ${ball.batter} off ${ball.bowler}`,
      tone: 'boundary',
    };
  }
  if (ball.batterRuns === 4) {
    return {
      text: `${overLabel} · FOUR! ${ball.batter} off ${ball.bowler}`,
      tone: 'boundary',
    };
  }
  if (!ball.isLegal) {
    const extraLabel = ball.wideRuns > 0 ? 'Wide' : 'No-ball';
    return {
      text: `${overLabel} · ${extraLabel} (+${ball.totalRuns}) · ${ball.bowler}`,
      tone: 'extra',
    };
  }
  const runWord = ball.totalRuns === 1 ? '1 run' : `${ball.totalRuns} runs`;
  return {
    text: `${overLabel} · ${runWord} · ${ball.bowler} to ${ball.batter}`,
    tone: 'normal',
  };
}

export function deriveMatchStatusLabel(
  match: Pick<MatchSummary, 'status' | 'formatOvers'>,
  score: ScoreProjection,
  innings: number
): 'LIVE' | 'INNINGS BREAK' | 'COMPLETED' {
  const normalized = match.status.toLowerCase();
  if (normalized === 'completed' || normalized === 'finished') return 'COMPLETED';
  if (normalized === 'innings_break' || normalized === 'break') return 'INNINGS BREAK';
  if (innings === 2 && score.targetRuns && score.runs >= score.targetRuns) return 'COMPLETED';
  if (
    innings === 1 &&
    (score.wickets >= 10 || score.legalBalls >= match.formatOvers * 6)
  ) {
    return 'INNINGS BREAK';
  }
  if (
    innings === 2 &&
    (score.wickets >= 10 || score.legalBalls >= match.formatOvers * 6)
  ) {
    return 'COMPLETED';
  }
  return 'LIVE';
}

export function buildPinnedSnapshot(params: {
  match: MatchSummary;
  score?: ScoreProjection;
  cycle?: number;
  innings?: number;
  seq?: number;
  latestBall?: BallFrame | null;
  connStatus?: PinConnectionStatus;
}): PinnedScoreSnapshot {
  const { match } = params;
  const score = params.score ?? match.score;
  const cycle = params.cycle ?? match.currentCycle;
  const innings = params.innings ?? match.currentInnings;
  const seq = params.seq ?? match.lastSeq;
  const ballInfo = formatBallHighlight(params.latestBall);

  return {
    matchId: match.id,
    matchName: match.name,
    battingTeamName: match.battingTeam?.name ?? 'Batting Team',
    battingTeamShort: match.battingTeam?.shortName ?? 'BAT',
    battingTeamColor: match.battingTeam?.color || '#8B1E24',
    bowlingTeamName: match.bowlingTeam?.name ?? 'Bowling Team',
    bowlingTeamShort: match.bowlingTeam?.shortName ?? 'BOWL',
    bowlingTeamColor: match.bowlingTeam?.color || '#1F1B1A',
    cycle,
    innings,
    statusLabel: deriveMatchStatusLabel(match, score, innings),
    score,
    seq,
    lastBallText: ballInfo.text,
    lastBallTone: ballInfo.tone,
    connStatus: params.connStatus ?? 'live',
    updatedAt: Date.now(),
  };
}

/**
 * Draws the compact scoreboard onto an HTMLCanvasElement for Mobile Video Picture-in-Picture.
 */
export function drawScoreboardToCanvas(
  canvas: HTMLCanvasElement,
  snap: PinnedScoreSnapshot,
  isDarkTheme: boolean
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;

  const bg = isDarkTheme ? '#171413' : '#FAF8F5';
  const cardBg = isDarkTheme ? '#221E1C' : '#FFFFFF';
  const border = isDarkTheme ? '#3B3431' : '#E3DDD5';
  const textPrimary = isDarkTheme ? '#F5F2ED' : '#1F1B1A';
  const textMuted = isDarkTheme ? '#B8AEA6' : '#6B625D';
  const crimson = '#8B1E24';
  const gold = '#C47F17';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Top Crimson Broadcast Header
  ctx.fillStyle = crimson;
  ctx.fillRect(0, 0, w, 66);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('krikbuzz.live', 24, 41);

  // Status pill
  const statusText = `${snap.statusLabel} · #${snap.seq}`;
  ctx.font = '700 18px system-ui, -apple-system, sans-serif';
  const statusWidth = ctx.measureText(statusText).width + 26;
  ctx.fillStyle = snap.connStatus === 'live' ? '#15803D' : '#B45309';
  ctx.beginPath();
  ctx.roundRect(w - statusWidth - 20, 16, statusWidth, 34, 17);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(statusText, w - statusWidth - 7, 39);

  // Main Card
  ctx.fillStyle = cardBg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(20, 84, w - 40, h - 104, 14);
  ctx.fill();
  ctx.stroke();

  // Match context line
  ctx.fillStyle = textMuted;
  ctx.font = '600 18px system-ui, -apple-system, sans-serif';
  const targetStr = snap.score.targetRuns ? ` · Target ${snap.score.targetRuns}` : '';
  ctx.fillText(`Cycle ${snap.cycle} · Inn ${snap.innings}${targetStr}`, 40, 122);

  // Batting Team badge + score
  ctx.fillStyle = snap.battingTeamColor;
  ctx.beginPath();
  ctx.roundRect(40, 145, 76, 40, 8);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(snap.battingTeamShort, 53, 172);

  ctx.fillStyle = textPrimary;
  ctx.font = '800 54px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${snap.score.runs}/${snap.score.wickets}`, 132, 186);

  ctx.fillStyle = textMuted;
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(`(${snap.score.overs} ov)`, 132, 224);

  // Right-side CRR & vs team
  ctx.fillStyle = gold;
  ctx.font = '800 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(`CRR ${snap.score.runRate.toFixed(2)}`, w - 190, 178);
  ctx.fillStyle = textMuted;
  ctx.font = '600 19px system-ui, -apple-system, sans-serif';
  ctx.fillText(`vs ${snap.bowlingTeamShort}`, w - 190, 214);

  // Last ball event strip
  ctx.fillStyle =
    snap.lastBallTone === 'wicket'
      ? '#DC2626'
      : snap.lastBallTone === 'boundary'
        ? crimson
        : snap.lastBallTone === 'extra'
          ? '#D97706'
          : textPrimary;
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  const ballLine = snap.lastBallText ?? 'Waiting for next delivery...';
  ctx.fillText(ballLine.slice(0, 48), 40, h - 42);
}
