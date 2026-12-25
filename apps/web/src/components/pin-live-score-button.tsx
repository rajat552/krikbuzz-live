'use client';

import type { BallFrame, ScoreProjection } from '@krikbuzz/contracts';
import { Loader2, Pin, PinOff } from 'lucide-react';
import type { MatchSummary } from '@/lib/api-client';
import {
  buildPinnedSnapshot,
  hasMeaningfulScore,
  type PinConnectionStatus,
} from '@/lib/pip-capabilities';
import { usePinnedScore } from '@/lib/pinned-score-context';

interface PinLiveScoreButtonProps {
  match: MatchSummary;
  score?: ScoreProjection;
  cycle?: number;
  innings?: number;
  seq?: number;
  latestBall?: BallFrame | null;
  connStatus?: PinConnectionStatus;
  variant?: 'pill' | 'card';
}

export function PinLiveScoreButton({
  match,
  score,
  cycle,
  innings,
  seq,
  latestBall,
  connStatus = 'live',
  variant = 'pill',
}: PinLiveScoreButtonProps) {
  const { pinnedState, isPinning, pinMatch, unpin } = usePinnedScore();

  const isThisPinned = pinnedState?.matchId === match.id;
  const meaningful = hasMeaningfulScore({
    lastSeq: seq ?? match.lastSeq,
    score: score ?? match.score,
  });

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!meaningful && !isThisPinned) return;
    if (isThisPinned) {
      unpin();
      return;
    }
    const snapshot = buildPinnedSnapshot({
      match,
      score,
      cycle,
      innings,
      seq,
      latestBall,
      connStatus,
    });
    void pinMatch(snapshot);
  };

  if (variant === 'card') {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={isPinning || (!meaningful && !isThisPinned)}
        aria-pressed={isThisPinned}
        title={
          !meaningful && !isThisPinned
            ? 'Score updates will enable pinning'
            : isThisPinned
              ? 'Unpin Score'
              : 'Pin Live Score'
        }
        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] disabled:cursor-not-allowed disabled:opacity-45 ${
          isThisPinned
            ? 'bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]'
            : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-primary-text)] hover:bg-[var(--color-primary-soft)]'
        }`}
      >
        {isPinning ? (
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
        ) : isThisPinned ? (
          <PinOff className="h-3 w-3" aria-hidden="true" />
        ) : (
          <Pin className="h-3 w-3" aria-hidden="true" />
        )}
        <span className="sm:hidden">{isThisPinned ? 'Pinned' : 'Pin Score'}</span>
        <span className="hidden sm:inline">{isThisPinned ? 'Score Pinned' : 'Pin Live Score'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPinning || (!meaningful && !isThisPinned)}
      aria-pressed={isThisPinned}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] disabled:cursor-not-allowed disabled:opacity-50 ${
        isThisPinned
          ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]'
          : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
      }`}
    >
      {isPinning ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
      ) : isThisPinned ? (
        <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Pin className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span>
        {isPinning ? 'Pinning...' : isThisPinned ? 'Unpin Score' : 'Pin Live Score'}
      </span>
    </button>
  );
}
