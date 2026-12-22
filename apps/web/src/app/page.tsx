'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  MessageSquare,
  RefreshCw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';

export default function HomePage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['matches'],
    queryFn: apiClient.getMatches,
    refetchInterval: 5000,
  });

  const primaryMatch = data?.matches?.[0];
  const primaryMatchId = primaryMatch?.id ?? 'demo';

  const recentBallsQuery = useQuery({
    queryKey: ['home-balls', primaryMatchId],
    queryFn: () => apiClient.getBalls(primaryMatchId, Math.max(0, (primaryMatch?.lastSeq ?? 4) - 4)),
    enabled: Boolean(primaryMatch),
    refetchInterval: 5000,
  });

  const leaderboardQuery = useQuery({
    queryKey: ['home-leaderboard', primaryMatchId],
    queryFn: () => apiClient.getLeaderboard(primaryMatchId),
    enabled: Boolean(primaryMatch),
    refetchInterval: 10000,
  });

  const recentBalls = (recentBallsQuery.data?.balls ?? []).slice(-4).reverse();
  const topLeaders = (leaderboardQuery.data?.leaderboard ?? []).slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Secondary Match Ticker & Quick Access Strip */}
      <div
        aria-label="Match ticker and quick access"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs"
      >
        <div className="flex items-center gap-3 overflow-x-auto">
          <span className="shrink-0 font-bold uppercase tracking-wider text-emerald-400">
            Matches
          </span>
          {primaryMatch ? (
            <Link
              href={`/match/${primaryMatch.id}`}
              className="shrink-0 inline-flex items-center gap-2 rounded-md bg-[var(--bg-elevated)] px-2.5 py-1 text-slate-200 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-semibold">{primaryMatch.battingTeam?.shortName ?? 'LIVE'}</span>
              <span className="tabular-nums text-emerald-300">
                {primaryMatch.score.runs}/{primaryMatch.score.wickets} ({primaryMatch.score.overs})
              </span>
            </Link>
          ) : (
            <span className="text-slate-400">Loading fixtures...</span>
          )}
        </div>

        <nav aria-label="Quick access" className="flex items-center gap-2 overflow-x-auto">
          <Link
            href={`/match/${primaryMatchId}`}
            className="shrink-0 rounded-md px-2.5 py-1 text-slate-300 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            Match Centre
          </Link>
          <Link
            href={`/match/${primaryMatchId}#predictions`}
            className="shrink-0 rounded-md px-2.5 py-1 text-slate-300 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            Predictions
          </Link>
          <Link
            href={`/match/${primaryMatchId}#leaderboard`}
            className="shrink-0 rounded-md px-2.5 py-1 text-slate-300 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            Leaderboard
          </Link>
          <Link
            href={`/match/${primaryMatchId}#ask`}
            className="shrink-0 rounded-md px-2.5 py-1 text-emerald-300 hover:bg-slate-800 hover:text-emerald-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            Ask AI
          </Link>
        </nav>
      </div>

      {/* Hero Spotlight */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-gradient-to-br from-[var(--bg-surface)] to-[#0c1628] p-6 sm:p-8">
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
          <div className="flex flex-wrap gap-3 pt-1">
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

      {/* Active Matches Rail */}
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
          <div className="flex gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-2 md:overflow-visible md:pb-0">
            {data.matches.map((match) => (
              <Link
                key={match.id}
                href={`/match/${match.id}`}
                className="group block min-w-[300px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 transition hover:border-emerald-500/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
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

      {/* Data-Driven 3-Column Desktop Insights */}
      <section aria-label="Match insights" className="grid gap-4 lg:grid-cols-12">
        {/* Left: Recent Ball Moments */}
        <div className="lg:col-span-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <Activity className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              Latest Deliveries
            </h3>
            <Link href={`/match/${primaryMatchId}`} className="text-xs text-emerald-400 hover:underline">
              Full feed
            </Link>
          </div>
          {recentBalls.length === 0 ? (
            <p className="mt-3 text-xs text-slate-400">
              No deliveries recorded yet for the current sequence window.
            </p>
          ) : (
            <ul className="mt-3 space-y-2 text-xs">
              {recentBalls.map((b) => (
                <li
                  key={b.seq}
                  className="flex items-center justify-between rounded-lg bg-[var(--bg-elevated)]/60 px-3 py-2"
                >
                  <span className="truncate pr-2 text-slate-300">
                    <span className="font-semibold text-emerald-400 tabular-nums">#{b.seq}</span>{' '}
                    {b.bowler} to {b.batter}
                  </span>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 font-bold tabular-nums ${
                      b.isWicket
                        ? 'bg-red-600 text-white'
                        : b.batterRuns >= 4
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    {b.isWicket ? 'W' : `${b.totalRuns}r`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Centre: Predictions & Fan Chat */}
        <div className="lg:col-span-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <Sparkles className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <h3 className="text-sm font-bold text-white">Interactive Match Hub</h3>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Lock in next-over predictions (`0-5`, `6-10`, `11+`), join AI-moderated fan chat (5 msgs / 10s), or ask grounded match questions.
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/match/${primaryMatchId}#predictions`}
              className="rounded-lg bg-emerald-600/20 border border-emerald-500/30 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-600/30"
            >
              Predict Next Over
            </Link>
            <Link
              href={`/match/${primaryMatchId}#ask`}
              className="rounded-lg bg-sky-600/20 border border-sky-500/30 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-600/30"
            >
              Ask the Match
            </Link>
          </div>
        </div>

        {/* Right: Cycle Leaderboard Preview */}
        <div className="lg:col-span-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
              Leaderboard Preview
            </h3>
            <Link
              href={`/match/${primaryMatchId}#leaderboard`}
              className="text-xs text-emerald-400 hover:underline"
            >
              View all
            </Link>
          </div>
          {topLeaders.length === 0 ? (
            <p className="mt-3 text-xs text-slate-400">
              No settled predictions yet in this cycle. Be the first on the board!
            </p>
          ) : (
            <ul className="mt-3 space-y-2 text-xs">
              {topLeaders.map((item) => (
                <li
                  key={item.userId}
                  className="flex items-center justify-between rounded-lg bg-[var(--bg-elevated)]/60 px-3 py-2"
                >
                  <span className="text-slate-200">
                    <span className="mr-2 font-bold tabular-nums text-amber-300">#{item.rank}</span>
                    {item.name}
                  </span>
                  <span className="font-bold tabular-nums text-emerald-400">{item.points} pts</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
