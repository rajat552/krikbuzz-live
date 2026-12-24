'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { ArrowRight, Calendar, CheckCircle2, Radio, RefreshCw } from 'lucide-react';
import { apiClient } from '@/lib/api-client';

export default function MatchesAndCyclesPage() {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const matchesQuery = useQuery({
    queryKey: ['matches'],
    queryFn: apiClient.getMatches,
    refetchInterval: 5000,
  });

  const cyclesQuery = useQuery({
    queryKey: ['cycles', 'demo'],
    queryFn: () => apiClient.getMatchCycles('demo'),
    refetchInterval: 10000,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs">
        <div>
          <h1 className="text-xl font-extrabold text-[var(--color-text-primary)]">
            Schedule &amp; Cycle Results
          </h1>
          <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
            Live match status and completed simulation cycles persisted in PostgreSQL.
          </p>
        </div>
        <button
          type="button"
          disabled={isRefreshing}
          onClick={async () => {
            setIsRefreshing(true);
            try {
              await Promise.all([
                matchesQuery.refetch(),
                cyclesQuery.refetch(),
                new Promise((r) => setTimeout(r, 350)),
              ]);
            } finally {
              setIsRefreshing(false);
            }
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)] disabled:opacity-60 transition"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      </div>

      {/* Live Match Card */}
      <section aria-labelledby="live-now-heading" className="space-y-2.5">
        <h2
          id="live-now-heading"
          className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-primary-text)]"
        >
          Live Now
        </h2>
        {matchesQuery.isLoading ? (
          <div className="h-28 animate-pulse rounded-md bg-[var(--color-surface)] border border-[var(--color-border)]" />
        ) : matchesQuery.isError ? (
          <div role="alert" className="rounded-md border border-[var(--color-danger-border)] bg-[var(--color-danger-soft)] p-4 text-sm text-[var(--color-danger)]">
            Failed to load live match status.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {(matchesQuery.data?.matches ?? []).map((m) => (
              <Link
                key={m.id}
                href={`/match/${m.id}`}
                className="flex items-center justify-between rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs hover:border-[var(--color-primary)] transition"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-danger)]">
                    <Radio className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
                    <span>
                      {m.status.toUpperCase()} · Cycle {m.currentCycle} · Innings {m.currentInnings}
                    </span>
                  </div>
                  <div className="mt-1 text-base font-extrabold text-[var(--color-text-primary)]">{m.name}</div>
                  <div className="mt-1 text-sm tabular-nums text-[var(--color-text-secondary)]">
                    {m.battingTeam?.shortName}:{' '}
                    <strong className="text-[var(--color-text-primary)]">
                      {m.score.runs}/{m.score.wickets}
                    </strong>{' '}
                    ({m.score.overs} ov)
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-[var(--color-primary-text)]" aria-hidden="true" />
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Recent Cycles */}
      <section aria-labelledby="cycles-heading" className="space-y-2.5">
        <h2
          id="cycles-heading"
          className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-text-secondary)]"
        >
          Demo Match Cycles
        </h2>
        {cyclesQuery.isLoading ? (
          <div className="h-48 animate-pulse rounded-md bg-[var(--color-surface)] border border-[var(--color-border)]" />
        ) : (cyclesQuery.data?.cycles ?? []).length === 0 ? (
          <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-text-muted)]">
            No match cycles recorded yet.
          </div>
        ) : (
          <div className="overflow-hidden rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xs">
            <ul className="divide-y divide-[var(--color-border)]">
              {(cyclesQuery.data?.cycles ?? []).map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm">
                  <div className="flex items-center gap-3">
                    {c.status === 'live' ? (
                      <Radio className="h-4 w-4 text-[var(--color-danger)] animate-pulse" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-[var(--color-primary-text)]" aria-hidden="true" />
                    )}
                    <div>
                      <div className="font-bold text-[var(--color-text-primary)]">Cycle #{c.cycle}</div>
                      <div className="flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
                        <Calendar className="h-3 w-3" aria-hidden="true" />
                        <span>Started {new Date(c.startedAt).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <span
                      className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                        c.status === 'live'
                          ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]'
                          : 'bg-[var(--color-surface-elevated)] text-[var(--color-text-secondary)]'
                      }`}
                    >
                      {c.resultSummary ?? (c.status === 'live' ? 'In Progress' : 'Completed')}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
