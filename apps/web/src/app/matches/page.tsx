'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { ArrowRight, Calendar, CheckCircle2, Radio, RefreshCw } from 'lucide-react';
import { apiClient } from '@/lib/api-client';

export default function MatchesAndCyclesPage() {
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
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Schedule &amp; Cycle Results</h1>
          <p className="mt-1 text-sm text-slate-400">
            Live match status and completed simulation cycles persisted in PostgreSQL.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void matchesQuery.refetch();
            void cyclesQuery.refetch();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </button>
      </div>

      {/* Live Match Card */}
      <section aria-labelledby="live-now-heading" className="space-y-3">
        <h2 id="live-now-heading" className="text-sm font-bold uppercase tracking-wider text-emerald-400">
          Live Now
        </h2>
        {matchesQuery.isLoading ? (
          <div className="h-32 animate-pulse rounded-xl bg-[var(--bg-surface)]" />
        ) : matchesQuery.isError ? (
          <div role="alert" className="rounded-xl border border-red-500/40 bg-red-950/30 p-4 text-sm text-red-200">
            Failed to load live match status.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {(matchesQuery.data?.matches ?? []).map((m) => (
              <Link
                key={m.id}
                href={`/match/${m.id}`}
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 hover:border-[#009270]"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                    <Radio className="h-3.5 w-3.5 animate-pulse" />
                    <span>
                      {m.status.toUpperCase()} · Cycle {m.currentCycle} · Innings {m.currentInnings}
                    </span>
                  </div>
                  <div className="mt-1 text-lg font-bold text-white">{m.name}</div>
                  <div className="mt-1 text-sm tabular-nums text-slate-300">
                    {m.battingTeam?.shortName}: <strong>{m.score.runs}/{m.score.wickets}</strong> ({m.score.overs} ov)
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-emerald-400" />
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Recent Cycles */}
      <section aria-labelledby="cycles-heading" className="space-y-3">
        <h2 id="cycles-heading" className="text-sm font-bold uppercase tracking-wider text-slate-300">
          Demo Match Cycles
        </h2>
        {cyclesQuery.isLoading ? (
          <div className="h-48 animate-pulse rounded-xl bg-[var(--bg-surface)]" />
        ) : (cyclesQuery.data?.cycles ?? []).length === 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-sm text-slate-400">
            No match cycles recorded yet.
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <ul className="divide-y divide-[var(--border-subtle)]">
              {(cyclesQuery.data?.cycles ?? []).map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
                  <div className="flex items-center gap-3">
                    {c.status === 'live' ? (
                      <Radio className="h-4 w-4 text-emerald-400 animate-pulse" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-sky-400" />
                    )}
                    <div>
                      <div className="font-semibold text-white">Cycle #{c.cycle}</div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400">
                        <Calendar className="h-3 w-3" />
                        <span>Started {new Date(c.startedAt).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        c.status === 'live'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-slate-800 text-slate-300'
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
