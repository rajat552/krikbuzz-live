'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Activity, ArrowRight, RefreshCw, Trophy, MessageSquare, Sparkles } from 'lucide-react';
import { apiClient } from '@/lib/api-client';

export default function HomePage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['matches'],
    queryFn: apiClient.getMatches,
    refetchInterval: 5000,
  });

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-gradient-to-br from-[var(--bg-surface)] to-[#0c1628] p-6 sm:p-10">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            Live Real-Time Match Centre
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Every delivery, synchronized to the ball.
          </h1>
          <p className="text-base text-slate-300 sm:text-lg">
            Follow the continuous <code className="rounded bg-slate-800 px-1.5 py-0.5 text-emerald-300">demo</code> match
            with ordered WebSocket replay, next-over predictions, AI-moderated fan chat, and data-grounded match Q&amp;A.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/match/demo"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <span>Open Live Match Centre</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              Create Fan Account
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="matches-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="matches-heading" className="text-xl font-bold text-white">
            Active Matches
          </h2>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>

        {isLoading && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="h-44 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
          </div>
        )}

        {isError && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/40 bg-red-950/30 p-5 text-sm text-red-200"
          >
            <p className="font-semibold">Unable to load live matches</p>
            <p className="mt-1 text-red-300">
              {error instanceof Error ? error.message : 'Please check that the API server is running.'}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-3 rounded bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500"
            >
              Retry
            </button>
          </div>
        )}

        {data && data.matches.length === 0 && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-slate-400">
            No matches are currently scheduled.
          </div>
        )}

        {data && data.matches.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {data.matches.map((match) => (
              <Link
                key={match.id}
                href={`/match/${match.id}`}
                className="group block rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 transition hover:border-emerald-500/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-emerald-400">
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                    {match.status} · Cycle {match.currentCycle} · Inn {match.currentInnings}
                  </span>
                  <span className="tabular-nums text-slate-400">Seq #{match.lastSeq}</span>
                </div>

                <h3 className="mt-2 text-lg font-bold text-white group-hover:text-emerald-300">
                  {match.name}
                </h3>

                <div className="mt-4 flex items-baseline justify-between border-t border-[var(--border-subtle)] pt-4">
                  <div>
                    <div className="text-xs font-medium text-slate-400">
                      {match.battingTeam?.name ?? 'Batting'}
                    </div>
                    <div className="mt-0.5 text-3xl font-extrabold tabular-nums text-white">
                      {match.score.runs}/{match.score.wickets}
                      <span className="ml-2 text-sm font-medium text-slate-400">
                        ({match.score.overs} ov)
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-400">Run Rate</div>
                    <div className="text-base font-bold tabular-nums text-amber-300">
                      {match.score.runRate.toFixed(2)}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs text-emerald-400">
                  <span>Enter Match Centre</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <Activity className="h-5 w-5 text-emerald-400" aria-hidden="true" />
          <h3 className="mt-3 font-semibold text-white">Race-Free Replay</h3>
          <p className="mt-1 text-sm text-slate-400">
            Every delivery is persisted with a monotonic sequence number and replayed in strict order after reconnect.
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <Trophy className="h-5 w-5 text-amber-400" aria-hidden="true" />
          <h3 className="mt-3 font-semibold text-white">Over Predictions</h3>
          <p className="mt-1 text-sm text-slate-400">
            Predict next-over runs (0-5, 6-10, 11+). Windows lock atomically on the first ball and score 10/3/0 points.
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-sky-400" aria-hidden="true" />
            <Sparkles className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          </div>
          <h3 className="mt-3 font-semibold text-white">Moderated Chat &amp; Grounded AI</h3>
          <p className="mt-1 text-sm text-slate-400">
            5 messages/10s rate limit with AI moderation, async ball commentary, and SQL-grounded Ask the Match Q&amp;A.
          </p>
        </div>
      </section>
    </div>
  );
}
