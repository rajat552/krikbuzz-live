'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { ArrowRight, RefreshCw, Trophy } from 'lucide-react';
import { apiClient } from '@/lib/api-client';

export default function LeaderboardPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['leaderboard', 'demo'],
    queryFn: () => apiClient.getLeaderboard('demo'),
    refetchInterval: 5000,
  });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-extrabold text-[var(--color-text-primary)]">
            <Trophy className="h-5 w-5 text-[var(--color-accent)]" aria-hidden="true" />
            <span>Prediction Leaderboard</span>
          </h1>
          <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
            {data ? `Cycle ${data.cycle} rankings` : 'Current cycle rankings'} · 10 pts exact bucket, 3 pts adjacent.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <Link
            href="/match/demo#predict"
            className="inline-flex items-center gap-1.5 rounded bg-[var(--color-primary)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--color-primary-hover)]"
          >
            <span>Make Prediction</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {isLoading && (
        <div className="h-64 animate-pulse rounded-md bg-[var(--color-surface)] border border-[var(--color-border)]" />
      )}

      {isError && (
        <div role="alert" className="rounded-md border border-red-300 bg-[var(--color-danger-soft)] p-5 text-sm text-[var(--color-danger)]">
          Unable to load leaderboard. Please try again.
        </div>
      )}

      {data && data.leaderboard.length === 0 && (
        <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center shadow-xs">
          <p className="text-sm text-[var(--color-text-secondary)]">
            No settled predictions yet in Cycle {data.cycle}.
          </p>
          <Link
            href="/match/demo#predict"
            className="mt-4 inline-flex items-center gap-1.5 rounded bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--color-primary-hover)]"
          >
            Predict Next Over
          </Link>
        </div>
      )}

      {data && data.leaderboard.length > 0 && (
        <div className="overflow-hidden rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-xs font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
              <tr>
                <th className="px-5 py-3">Rank</th>
                <th className="px-5 py-3">Fan</th>
                <th className="px-5 py-3 text-right">Exact Hits</th>
                <th className="px-5 py-3 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {data.leaderboard.map((row) => (
                <tr key={row.userId} className="hover:bg-[var(--color-surface-elevated)]">
                  <td className="px-5 py-3.5 font-extrabold tabular-nums text-[var(--color-primary)]">
                    #{row.rank}
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-[var(--color-text-primary)]">{row.name}</td>
                  <td className="px-5 py-3.5 text-right tabular-nums text-[var(--color-text-secondary)]">
                    {row.exactCount ?? 0}
                  </td>
                  <td className="px-5 py-3.5 text-right font-extrabold tabular-nums text-[var(--color-primary)]">
                    {row.points}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
