'use client';

import Link from 'next/link';
import { ExternalLink, PinOff, X } from 'lucide-react';
import { usePinnedScore } from '@/lib/pinned-score-context';

export function PinnedScoreBanner() {
  const { pinnedState, pinMode, notice, clearNotice, unpin } = usePinnedScore();

  return (
    <>
      {notice && (
        <div
          role="status"
          className="fixed bottom-16 left-3 right-3 z-[55] mx-auto flex max-w-md items-center justify-between gap-3 rounded-lg border border-[var(--color-warning-border)] bg-[var(--color-surface)] px-3.5 py-2.5 text-xs text-[var(--color-text-primary)] shadow-lg md:bottom-4 md:left-auto md:right-4"
        >
          <span className="leading-snug text-[var(--color-text-secondary)]">{notice}</span>
          <button
            type="button"
            onClick={clearNotice}
            aria-label="Dismiss notice"
            className="shrink-0 rounded p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {pinnedState && pinMode === 'in-app' && (
        <aside
          aria-label="In-app pinned live scorebar"
          className="fixed bottom-14 inset-x-2.5 z-[52] mx-auto max-w-md overflow-hidden rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] shadow-xl md:bottom-4 md:left-auto md:right-4 md:w-96"
        >
          <div className="flex items-center justify-between bg-[var(--color-primary)] px-3 py-1.5 text-[11px] font-bold text-white">
            <span className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{
                  backgroundColor: pinnedState.connStatus === 'live' ? '#4ADE80' : '#FBBF24',
                }}
              />
              <span>In-App Scorebar · {pinnedState.statusLabel}</span>
            </span>
            <span className="tabular-nums opacity-85">#{pinnedState.seq}</span>
          </div>

          <div className="p-3">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <span
                  className="rounded px-1.5 py-0.5 text-[10px] font-extrabold text-white"
                  style={{ backgroundColor: pinnedState.battingTeamColor }}
                >
                  {pinnedState.battingTeamShort}
                </span>
                <span className="text-xl font-extrabold tabular-nums text-[var(--color-text-primary)]">
                  {pinnedState.score.runs}/{pinnedState.score.wickets}
                </span>
                <span className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  ({pinnedState.score.overs} ov)
                </span>
              </div>
              <span className="text-xs font-bold tabular-nums text-[var(--color-accent)]">
                CRR {pinnedState.score.runRate.toFixed(2)}
              </span>
            </div>

            {pinnedState.lastBallText && (
              <p className="mt-1.5 truncate text-[11px] font-medium text-[var(--color-text-secondary)]">
                {pinnedState.lastBallText}
              </p>
            )}

            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--color-border)] pt-2">
              <Link
                href={`/match/${pinnedState.matchId}`}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--color-primary-text)] hover:underline"
              >
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span>Open Match Centre</span>
              </Link>
              <button
                type="button"
                onClick={unpin}
                className="inline-flex items-center gap-1 rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)]"
              >
                <PinOff className="h-3 w-3" aria-hidden="true" />
                <span>Unpin Score</span>
              </button>
            </div>
          </div>
        </aside>
      )}
    </>
  );
}
