'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import React, { useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Calendar,
  ChevronRight,
  MessageSquare,
  Radio,
  RefreshCw,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { PinLiveScoreButton } from '@/components/pin-live-score-button';

export default function HomePage() {
  const [showNotice, setShowNotice] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const matchesQuery = useQuery({
    queryKey: ['matches'],
    queryFn: apiClient.getMatches,
    refetchInterval: 4000,
  });

  const matches = matchesQuery.data?.matches ?? [];
  const demoMatch = matches[0];
  const tailSince = demoMatch ? Math.max(0, demoMatch.lastSeq - 8) : 0;

  const ballsQuery = useQuery({
    queryKey: ['home-latest-balls', demoMatch?.id, tailSince],
    queryFn: () => apiClient.getBalls(demoMatch!.id, tailSince),
    enabled: Boolean(demoMatch),
    refetchInterval: 5000,
  });

  const playerStatsQuery = useQuery({
    queryKey: ['home-player-stats'],
    queryFn: () => apiClient.getPlayerStats('demo'),
    refetchInterval: 8000,
  });

  const leaderboardQuery = useQuery({
    queryKey: ['home-leaderboard'],
    queryFn: () => apiClient.getLeaderboard('demo'),
    refetchInterval: 8000,
  });

  const cyclesQuery = useQuery({
    queryKey: ['home-cycles'],
    queryFn: () => apiClient.getMatchCycles('demo'),
    refetchInterval: 10000,
  });

  const latestBalls = (ballsQuery.data?.balls ?? []).slice(-6).reverse();
  const topLeaders = (leaderboardQuery.data?.leaderboard ?? []).slice(0, 5);
  const recentCycles = (cyclesQuery.data?.cycles ?? []).slice(0, 3);
  const topBatter = playerStatsQuery.data?.currentCycle.batting[0] ?? null;
  const topBowler = playerStatsQuery.data?.currentCycle.bowling[0] ?? null;

  return (
    <div className="space-y-4">
      {/* Compact Editorial Page Heading & Freshness */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold tracking-tight text-[var(--color-text-primary)] sm:text-xl">
            Live Cricket Match Centre
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Sequenced delivery stream, over predictions, AI commentary, and grounded Q&amp;A.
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
                ballsQuery.refetch(),
                leaderboardQuery.refetch(),
                cyclesQuery.refetch(),
                playerStatsQuery.refetch(),
                new Promise((r) => setTimeout(r, 350)),
              ]);
            } finally {
              setIsRefreshing(false);
            }
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] disabled:opacity-60 transition"
        >
          <RefreshCw className={`h-3 w-3 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      </div>

      {/* 1. Horizontal Live Match Scorecards Strip */}
      <section data-tour="home-dashboard" aria-label="Live Match Scorecards" className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
            Live &amp; Recent Matches
          </h2>
          {demoMatch && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-primary-text)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)] animate-pulse" />
              <span>Ball #{demoMatch.lastSeq}</span>
            </span>
          )}
        </div>

        {matchesQuery.isLoading ? (
          <div className="grid gap-3 md:grid-cols-3">
            <div className="h-36 animate-pulse rounded-md bg-[var(--color-surface)] border border-[var(--color-border)]" />
            <div className="hidden md:block h-36 animate-pulse rounded-md bg-[var(--color-surface)] border border-[var(--color-border)]" />
            <div className="hidden md:block h-36 animate-pulse rounded-md bg-[var(--color-surface)] border border-[var(--color-border)]" />
          </div>
        ) : matchesQuery.isError ? (
          <div
            role="alert"
            className="rounded-md border border-[var(--color-danger-border)] bg-[var(--color-danger-soft)] p-4 text-sm text-[var(--color-danger)]"
          >
            <p className="font-semibold">Unable to load live matches</p>
            <p className="mt-1 text-xs">
              {matchesQuery.error instanceof Error
                ? matchesQuery.error.message
                : 'Unable to reach the live match server. Please try again in a moment.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            {/* Primary Live Match Card */}
            {demoMatch && (
              <div className="flex flex-col justify-between overflow-hidden rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xs">
                <Link href={`/match/${demoMatch.id}`} className="block p-3.5 hover:bg-[var(--color-surface-elevated)] transition">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--color-text-muted)]">
                    <span className="truncate">
                      Cycle #{demoMatch.currentCycle} · Innings {demoMatch.currentInnings}
                    </span>
                    <span className="shrink-0 rounded-full bg-[var(--color-info)] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                      T20
                    </span>
                  </div>

                  <div className="mt-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2 font-bold text-[var(--color-text-primary)]">
                        <span
                          className="inline-flex h-5 w-7 items-center justify-center rounded text-[10px] font-extrabold text-white"
                          style={{ backgroundColor: demoMatch.battingTeam?.color || '#8b1e24' }}
                        >
                          {demoMatch.battingTeam?.shortName ?? 'MUM'}
                        </span>
                        <span>{demoMatch.battingTeam?.shortName ?? 'MUM'}</span>
                      </div>
                      <span className="font-extrabold tabular-nums text-[var(--color-text-primary)]">
                        {demoMatch.score.runs}-{demoMatch.score.wickets} ({demoMatch.score.overs})
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2 font-medium text-[var(--color-text-secondary)]">
                        <span
                          className="inline-flex h-5 w-7 items-center justify-center rounded text-[10px] font-extrabold text-white"
                          style={{ backgroundColor: demoMatch.bowlingTeam?.color || '#1f1b1a' }}
                        >
                          {demoMatch.bowlingTeam?.shortName ?? 'BLR'}
                        </span>
                        <span>{demoMatch.bowlingTeam?.shortName ?? 'BLR'}</span>
                      </div>
                      <span className="text-xs tabular-nums text-[var(--color-text-muted)]">
                        {demoMatch.score.targetRuns
                          ? `Target ${demoMatch.score.targetRuns}`
                          : 'Bowling'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--color-primary-text)]">
                      Live · CRR {demoMatch.score.runRate.toFixed(2)}
                    </span>
                    <span className="tabular-nums text-[11px] text-[var(--color-text-muted)]">
                      Seq #{demoMatch.lastSeq}
                    </span>
                  </div>
                </Link>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] bg-[var(--color-surface-muted)] px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
                  <PinLiveScoreButton
                    match={demoMatch}
                    latestBall={latestBalls[0] ?? null}
                    variant="card"
                  />
                  <div className="flex items-center gap-3">
                    <Link href={`/match/${demoMatch.id}#predict`} className="hover:text-[var(--color-primary-text)]">
                      PREDICT
                    </Link>
                    <Link href="/leaderboard" className="hover:text-[var(--color-primary-text)]">
                      LEADERBOARD
                    </Link>
                    <Link href="/matches" className="hover:text-[var(--color-primary-text)]">
                      SCHEDULE
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* Recent Cycle Cards */}
            {recentCycles.slice(0, 2).map((c) => (
              <div
                key={c.id}
                className="flex flex-col justify-between overflow-hidden rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xs"
              >
                <Link href="/matches" className="block p-3.5 hover:bg-[var(--color-surface-elevated)] transition">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--color-text-muted)]">
                    <span className="truncate">Demo Series · Cycle #{c.cycle}</span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase text-white ${
                        c.status === 'live' ? 'bg-[var(--color-primary)]' : 'bg-[var(--color-secondary)]'
                      }`}
                    >
                      {c.status === 'live' ? 'LIVE' : 'DONE'}
                    </span>
                  </div>

                  <div className="mt-2.5 text-sm font-bold text-[var(--color-text-primary)]">
                    Mumbai Mavericks vs Bengaluru Strikers
                  </div>
                  <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                    Started {new Date(c.startedAt).toLocaleTimeString()}
                  </p>
                  <p className="mt-2.5 text-xs font-medium text-[var(--color-info-text)]">
                    {c.resultSummary ?? 'Continuous T20 simulation in progress'}
                  </p>
                </Link>

                <div className="flex items-center justify-end gap-3 border-t border-[var(--color-border)] bg-[var(--color-surface-muted)] px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
                  <Link href="/matches" className="hover:text-[var(--color-primary-text)]">
                    CYCLE RESULTS
                  </Link>
                  <Link href="/match/demo" className="hover:text-[var(--color-primary-text)]">
                    MATCH CENTRE
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Quick Access Strip */}
      <section aria-label="Quick Access" className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="mr-1 text-sm font-extrabold text-[var(--color-text-primary)]">
            Quick Access
          </span>
          <Link
            href="/match/demo"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-primary)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary-text)] transition"
          >
            <Activity className="h-3.5 w-3.5 text-[var(--color-primary-text)]" aria-hidden="true" />
            <span>Live Match Centre</span>
          </Link>
          <Link
            href="/match/demo#predict"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-primary)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary-text)] transition"
          >
            <Trophy className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
            <span>Over Predictions</span>
          </Link>
          <Link
            href="/match/demo#chat"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-primary)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary-text)] transition"
          >
            <MessageSquare className="h-3.5 w-3.5 text-[var(--color-info-text)]" aria-hidden="true" />
            <span>Fan Chat</span>
          </Link>
          <Link
            href="/match/demo#ask"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-primary)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary-text)] transition"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--color-primary-text)]" aria-hidden="true" />
            <span>Ask the Match (AI)</span>
          </Link>
          <Link
            href="/leaderboard"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-primary)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary-text)] transition"
          >
            <Calendar className="h-3.5 w-3.5 text-[var(--color-text-secondary)]" aria-hidden="true" />
            <span>Leaderboard</span>
          </Link>
        </div>
      </section>

      {/* 3. Dismissible Info Banner */}
      {showNotice && (
        <div className="flex items-start justify-between gap-3 rounded-md border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] px-4 py-3 text-xs text-[var(--color-text-primary)]">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-warning)]" aria-hidden="true" />
            <div>
              <div className="font-bold uppercase tracking-wider text-[var(--color-warning)]">
                LIVE DEMO NOTICE
              </div>
              <p className="mt-0.5 text-[var(--color-text-secondary)]">
                The <code className="rounded bg-[var(--color-warning-soft)] px-1 font-semibold">demo</code> match runs continuously with
                live ball-by-ball updates, AI-moderated fan chat, and instant Ask the Match answers.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowNotice(false)}
            aria-label="Dismiss notice"
            className="rounded p-1 text-[var(--color-warning)] hover:bg-[var(--color-warning-soft)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 4. Three-Column Editorial Grid */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left Column: Latest Deliveries */}
        <section
          aria-labelledby="latest-balls-heading"
          className="lg:col-span-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs"
        >
          <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2.5">
            <h2
              id="latest-balls-heading"
              className="text-sm font-extrabold uppercase tracking-wider text-[var(--color-primary-text)]"
            >
              Latest Deliveries
            </h2>
            <Link href="/match/demo" className="text-xs font-semibold text-[var(--color-info-text)] hover:underline">
              Full Feed
            </Link>
          </div>

          {latestBalls.length === 0 ? (
            <p className="py-6 text-xs text-[var(--color-text-muted)]">Waiting for next simulated ball...</p>
          ) : (
            <ul className="divide-y divide-[var(--color-border)]">
              {latestBalls.map((b) => (
                <li key={b.seq} className="py-3">
                  <Link href="/match/demo" className="group block">
                    <div className="flex items-center justify-between text-xs font-semibold text-[var(--color-text-primary)] group-hover:text-[var(--color-primary-text)]">
                      <span>
                        {b.over - 1}.{b.legalBallNo ?? b.delivery} · {b.bowler} to {b.batter}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                          b.isWicket
                            ? 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
                            : b.batterRuns >= 4
                              ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]'
                              : 'bg-[var(--color-surface-elevated)] text-[var(--color-text-secondary)]'
                        }`}
                      >
                        {b.isWicket ? 'W' : `${b.totalRuns} run${b.totalRuns === 1 ? '' : 's'}`}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--color-text-muted)] tabular-nums">
                      Score {b.score.runs}/{b.score.wickets} · Ball #{b.seq}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Center Column: Featured Match Hero Card */}
        <section
          aria-labelledby="featured-match-heading"
          className="lg:col-span-5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2.5">
              <h2
                id="featured-match-heading"
                className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]"
              >
                Featured Match Centre
              </h2>
              <span className="inline-flex items-center gap-1 rounded bg-[var(--color-danger)] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                <Radio className="h-3 w-3 animate-pulse" aria-hidden="true" />
                LIVE
              </span>
            </div>

            {demoMatch ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-md bg-gradient-to-r from-[#70151a] to-[#8b1e24] p-5 text-white shadow-xs">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#f3d49a]">
                    {demoMatch.name}
                  </div>
                  <div className="mt-2 flex items-baseline justify-between">
                    <div>
                      <div className="text-xs text-[#f9d6d8]">
                        {demoMatch.battingTeam?.name ?? 'Batting'}
                      </div>
                      <div className="text-4xl font-extrabold tabular-nums">
                        {demoMatch.score.runs}/{demoMatch.score.wickets}
                        <span className="ml-2 text-lg font-medium text-[#f9d6d8]">
                          ({demoMatch.score.overs} ov)
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-[#f9d6d8]">CRR</div>
                      <div className="text-xl font-bold tabular-nums text-[#f3d49a]">
                        {demoMatch.score.runRate.toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>

                <h3 className="text-lg font-extrabold leading-snug text-[var(--color-text-primary)]">
                  Live Ball-by-Ball Feed, Over Predictions &amp; Match Q&amp;A
                </h3>
                <p className="text-xs leading-relaxed text-[var(--color-text-secondary)]">
                  Open the full Match Centre to watch every delivery live, catch up on any missed
                  balls automatically, predict the next over&apos;s runs, chat with fans, and ask
                  questions based on real match stats.
                </p>

                {/* Recent 6-ball strip & Top Performers */}
                {latestBalls.length > 0 && (
                  <div className="rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                        Recent Balls
                      </span>
                      <div className="flex flex-wrap items-center gap-1">
                        {latestBalls
                          .slice()
                          .reverse()
                          .map((b) => (
                            <span
                              key={b.seq}
                              className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${
                                b.isWicket
                                  ? 'bg-[var(--color-danger)] text-white'
                                  : b.batterRuns >= 4
                                    ? 'bg-[var(--color-primary)] text-white'
                                    : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)]'
                              }`}
                            >
                              {b.isWicket ? 'W' : b.totalRuns}
                            </span>
                          ))}
                      </div>
                    </div>
                  </div>
                )}

                {(topBatter || topBowler) && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {topBatter && (
                      <Link
                        href="/leaderboard"
                        className="flex items-center gap-2.5 rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-2.5 hover:border-[var(--color-primary)] transition"
                      >
                        <span
                          aria-hidden="true"
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white"
                          style={{ backgroundColor: topBatter.teamColor || '#8B1E24' }}
                        >
                          {topBatter.name
                            .split(' ')
                            .map((p) => p[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-accent)]">
                            Top Batter
                          </div>
                          <div className="truncate text-xs font-bold text-[var(--color-text-primary)]">
                            {topBatter.name} · {topBatter.runs} ({topBatter.balls})
                          </div>
                        </div>
                      </Link>
                    )}
                    {topBowler && (
                      <Link
                        href="/leaderboard"
                        className="flex items-center gap-2.5 rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-2.5 hover:border-[var(--color-secondary)] transition"
                      >
                        <span
                          aria-hidden="true"
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white"
                          style={{ backgroundColor: topBowler.teamColor || '#0F5E6E' }}
                        >
                          {topBowler.name
                            .split(' ')
                            .map((p) => p[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-info-text)]">
                            Top Bowler
                          </div>
                          <div className="truncate text-xs font-bold text-[var(--color-text-primary)]">
                            {topBowler.name} · {topBowler.wickets}/{topBowler.runsConceded} ({topBowler.overs})
                          </div>
                        </div>
                      </Link>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="py-12 text-center text-sm text-[var(--color-text-muted)]">
                Loading featured match...
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5 border-t border-[var(--color-border)] pt-4">
            <Link
              href="/match/demo"
              className="inline-flex items-center gap-1.5 rounded bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--color-primary-hover)] transition"
            >
              <span>Open Live Match Centre</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-4 py-2 text-xs font-bold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)] transition"
            >
              <span>Create Fan Account</span>
            </Link>
          </div>
        </section>

        {/* Right Column: Cycle Leaderboard & Highlights */}
        <section
          aria-labelledby="home-leaders-heading"
          className="lg:col-span-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2.5">
              <h2
                id="home-leaders-heading"
                className="text-sm font-extrabold uppercase tracking-wider text-[var(--color-primary-text)]"
              >
                Top Predictors
              </h2>
              <Link href="/leaderboard" className="text-xs font-semibold text-[var(--color-info-text)] hover:underline">
                View All
              </Link>
            </div>

            {topLeaders.length === 0 ? (
              <p className="py-6 text-xs text-[var(--color-text-muted)]">
                No settled predictions yet in this cycle. Predict the next over to take #1!
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-[var(--color-border)]">
                {topLeaders.map((item) => (
                  <li key={item.userId} className="flex items-center justify-between py-2.5 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-[var(--color-text-primary)]">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-primary-soft)] text-[11px] font-bold text-[var(--color-primary-text)] tabular-nums">
                        {item.rank}
                      </span>
                      <span className="truncate max-w-[120px]">{item.name}</span>
                    </div>
                    <span className="font-bold tabular-nums text-[var(--color-primary-text)]">
                      {item.points} pts
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Link
            href="/match/demo#predict"
            className="mt-4 flex items-center justify-between rounded bg-[var(--color-surface-elevated)] px-3 py-2 text-xs font-bold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)] transition"
          >
            <span>Predict Next Over</span>
            <ChevronRight className="h-4 w-4 text-[var(--color-primary-text)]" aria-hidden="true" />
          </Link>
        </section>
      </div>
    </div>
  );
}
