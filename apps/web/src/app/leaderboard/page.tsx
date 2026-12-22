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
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white">
            <Trophy className="h-6 w-6 text-amber-400" aria-hidden="true" />
            <span>Prediction Leaderboard</span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {data ? `Cycle ${data.cycle} rankings` : 'Current cycle rankings'} · 10 pts exact bucket, 3 pts adjacent.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
          <Link
            href="/match/demo#predict"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#009270] px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600"
          >
            <span>Make Prediction</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {isLoading && (
        <div className="h-64 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
      )}

      {isError && (
        <div role="alert" className="rounded-xl border border-red-500/40 bg-red-950/30 p-5 text-sm text-red-200">
          Unable to load leaderboard. Please try again.
        </div>
      )}

      {data && data.leaderboard.length === 0 && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
          <p className="text-sm text-slate-300">No settled predictions yet in Cycle {data.cycle}.</p>
          <Link
            href="/match/demo#predict"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#009270] px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600"
          >
            Predict Next Over
          </Link>
        </div>
      )}

      {data && data.leaderboard.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3">Rank</th>
                <th className="px-5 py-3">Fan</th>
                <th className="px-5 py-3 text-right">Exact Hits</th>
                <th className="px-5 py-3 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {data.leaderboard.map((row) => (
                <tr key={row.userId} className="hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-bold tabular-nums text-amber-300">
                    #{row.rank}
                  </td>
                  <td className="px-5 py-3.5 font-medium text-white">{row.name}</td>
                  <td className="px-5 py-3.5 text-right tabular-nums text-slate-300">
                    {row.exactCount ?? 0}
                  </td>
                  <td className="px-5 py-3.5 text-right font-extrabold tabular-nums text-emerald-400">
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
