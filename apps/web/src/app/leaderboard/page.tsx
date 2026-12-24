'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { ArrowRight, Award, Flame, RefreshCw, Target, Trophy } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';

type StatsScope = 'cycle' | 'overall';
type StatsTab = 'batting' | 'bowling' | 'predictions';

export default function LeaderboardPage() {
  const { user } = useAuth();
  const [scope, setScope] = useState<StatsScope>('cycle');
  const [activeTab, setActiveTab] = useState<StatsTab>('batting');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const leaderboardQuery = useQuery({
    queryKey: ['leaderboard', 'demo'],
    queryFn: () => apiClient.getLeaderboard('demo'),
    refetchInterval: 5000,
  });

  const overallLeaderboardQuery = useQuery({
    queryKey: ['leaderboard-overall', 'demo'],
    queryFn: () => apiClient.getOverallLeaderboard('demo'),
    refetchInterval: 10000,
  });

  const playerStatsQuery = useQuery({
    queryKey: ['player-stats', 'demo'],
    queryFn: () => apiClient.getPlayerStats('demo'),
    refetchInterval: 5000,
  });

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        leaderboardQuery.refetch(),
        overallLeaderboardQuery.refetch(),
        playerStatsQuery.refetch(),
        new Promise((r) => setTimeout(r, 350)),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  };

  const statsBucket =
    scope === 'cycle' ? playerStatsQuery.data?.currentCycle : playerStatsQuery.data?.overall;
  const battingRows = statsBucket?.batting ?? [];
  const bowlingRows = statsBucket?.bowling ?? [];
  const topBatter = battingRows[0] ?? null;
  const topBowler = bowlingRows[0] ?? null;

  const predictionRows =
    scope === 'cycle'
      ? leaderboardQuery.data?.leaderboard ?? []
      : overallLeaderboardQuery.data?.leaderboard ?? [];

  const isLoading = playerStatsQuery.isLoading || leaderboardQuery.isLoading;
  const isError = playerStatsQuery.isError && leaderboardQuery.isError;
  const cycleNo = playerStatsQuery.data?.cycle ?? leaderboardQuery.data?.cycle;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-extrabold text-[var(--color-text-primary)]">
            <Trophy className="h-5 w-5 text-[var(--color-accent)]" aria-hidden="true" />
            <span>Match Stats &amp; Leaderboards</span>
          </h1>
          <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
            {cycleNo ? `Cycle ${cycleNo}` : 'Live match'} · Grounded batting, bowling, and fan prediction standings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Statistics scope"
            className="inline-flex rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-0.5 text-xs font-semibold"
          >
            <button
              type="button"
              onClick={() => setScope('cycle')}
              className={`rounded px-2.5 py-1 transition-colors ${
                scope === 'cycle'
                  ? 'bg-[var(--color-primary)] text-white'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              Current Cycle
            </button>
            <button
              type="button"
              onClick={() => setScope('overall')}
              className={`rounded px-2.5 py-1 transition-colors ${
                scope === 'overall'
                  ? 'bg-[var(--color-primary)] text-white'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              All-Time
            </button>
          </div>

          <button
            type="button"
            disabled={isRefreshing}
            onClick={handleRefresh}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)] disabled:opacity-60 transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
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

      {/* Top Performer Highlight Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-accent)]">
              Top Run Scorer
            </span>
            <Flame className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
          </div>
          {topBatter ? (
            <div className="mt-2 flex items-center gap-3">
              <span
                aria-hidden="true"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white"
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
                <p className="truncate text-base font-extrabold text-[var(--color-text-primary)]">
                  {topBatter.name}
                  {topBatter.teamShortName && (
                    <span className="ml-1.5 rounded bg-[var(--color-surface-elevated)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--color-text-secondary)]">
                      {topBatter.teamShortName}
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-xs tabular-nums text-[var(--color-text-secondary)]">
                  <strong className="text-sm font-extrabold text-[var(--color-primary-text)]">
                    {topBatter.runs}
                  </strong>{' '}
                  runs ({topBatter.balls}b · {topBatter.fours}&times;4, {topBatter.sixes}&times;6 · SR{' '}
                  {topBatter.strikeRate.toFixed(1)})
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-xs text-[var(--color-text-muted)]">Waiting for first delivery...</p>
          )}
        </div>

        <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-info-text)]">
              Top Wicket Taker
            </span>
            <Target className="h-4 w-4 text-[var(--color-info-text)]" aria-hidden="true" />
          </div>
          {topBowler ? (
            <div className="mt-2 flex items-center gap-3">
              <span
                aria-hidden="true"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white"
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
                <p className="truncate text-base font-extrabold text-[var(--color-text-primary)]">
                  {topBowler.name}
                  {topBowler.teamShortName && (
                    <span className="ml-1.5 rounded bg-[var(--color-surface-elevated)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--color-text-secondary)]">
                      {topBowler.teamShortName}
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-xs tabular-nums text-[var(--color-text-secondary)]">
                  <strong className="text-sm font-extrabold text-[var(--color-info-text)]">
                    {topBowler.wickets}
                  </strong>{' '}
                  {topBowler.wickets === 1 ? 'wicket' : 'wickets'} ({topBowler.overs} ov ·{' '}
                  {topBowler.runsConceded} runs · Econ {topBowler.economy.toFixed(2)})
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-xs text-[var(--color-text-muted)]">Waiting for bowling spells...</p>
          )}
        </div>

        <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-primary-text)]">
              Prediction Leader
            </span>
            <Award className="h-4 w-4 text-[var(--color-primary-text)]" aria-hidden="true" />
          </div>
          {predictionRows[0] ? (
            <div className="mt-2">
              <p className="text-base font-extrabold text-[var(--color-text-primary)]">
                {predictionRows[0].name}
              </p>
              <p className="mt-1 text-xs tabular-nums text-[var(--color-text-secondary)]">
                <strong className="text-sm font-extrabold text-[var(--color-primary-text)]">
                  {predictionRows[0].points}
                </strong>{' '}
                pts ({predictionRows[0].exactCount ?? 0} exact hits)
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs text-[var(--color-text-muted)]">
              {scope === 'cycle' && (overallLeaderboardQuery.data?.leaderboard.length ?? 0) > 0
                ? 'No settled predictions in current cycle yet — switch to All-Time.'
                : 'Predict an over on Match Centre to take #1.'}
            </p>
          )}
        </div>
      </div>

      {/* Category Tabs */}
      <div
        role="tablist"
        aria-label="Leaderboard categories"
        className="flex flex-wrap gap-2 border-b border-[var(--color-border)] pb-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'batting'}
          onClick={() => setActiveTab('batting')}
          className={`rounded-md px-3.5 py-2 text-xs font-bold transition-colors ${
            activeTab === 'batting'
              ? 'bg-[var(--color-primary)] text-white'
              : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] border border-[var(--color-border)] hover:text-[var(--color-text-primary)]'
          }`}
        >
          Top Run Scorers ({battingRows.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bowling'}
          onClick={() => setActiveTab('bowling')}
          className={`rounded-md px-3.5 py-2 text-xs font-bold transition-colors ${
            activeTab === 'bowling'
              ? 'bg-[var(--color-primary)] text-white'
              : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] border border-[var(--color-border)] hover:text-[var(--color-text-primary)]'
          }`}
        >
          Top Wicket Takers ({bowlingRows.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'predictions'}
          onClick={() => setActiveTab('predictions')}
          className={`rounded-md px-3.5 py-2 text-xs font-bold transition-colors ${
            activeTab === 'predictions'
              ? 'bg-[var(--color-primary)] text-white'
              : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] border border-[var(--color-border)] hover:text-[var(--color-text-primary)]'
          }`}
        >
          Fan Predictions ({predictionRows.length})
        </button>
      </div>

      {isLoading && (
        <div className="h-64 animate-pulse rounded-md border border-[var(--color-border)] bg-[var(--color-surface)]" />
      )}

      {isError && (
        <div
          role="alert"
          className="rounded-md border border-[var(--color-danger-border)] bg-[var(--color-danger-soft)] p-5 text-sm text-[var(--color-danger)]"
        >
          Unable to load leaderboard. Please try again.
        </div>
      )}

      {/* Batting Leaderboard Table */}
      {!isLoading && !isError && activeTab === 'batting' && (
        <div className="overflow-x-auto rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xs">
          {battingRows.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">
              No batting deliveries recorded yet.
            </div>
          ) : (
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-xs font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Batter</th>
                  <th className="px-4 py-3">Team</th>
                  <th className="px-4 py-3 text-right">R</th>
                  <th className="px-4 py-3 text-right">B</th>
                  <th className="px-4 py-3 text-right">4s</th>
                  <th className="px-4 py-3 text-right">6s</th>
                  <th className="px-4 py-3 text-right">SR</th>
                  <th className="px-4 py-3 text-right">Impact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {battingRows.map((row, idx) => {
                  const batImpact = Math.round(row.runs + row.fours * 1.5 + row.sixes * 2.5);
                  return (
                  <tr key={row.name} className="hover:bg-[var(--color-surface-elevated)]">
                    <td className="px-4 py-3 font-extrabold tabular-nums text-[var(--color-primary-text)]">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[var(--color-text-primary)]">
                      <span>{row.name}</span>
                      {idx === 0 && (
                        <span className="ml-2 inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                          Orange Cap
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block rounded bg-[var(--color-surface-elevated)] px-2 py-0.5 text-xs font-bold text-[var(--color-text-secondary)]">
                        {row.teamShortName ?? '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold tabular-nums text-[var(--color-primary-text)]">
                      {row.runs}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[var(--color-text-secondary)]">
                      {row.balls}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[var(--color-text-secondary)]">
                      {row.fours}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[var(--color-text-secondary)]">
                      {row.sixes}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-[var(--color-text-primary)]">
                      {row.strikeRate.toFixed(1)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-[var(--color-accent)]">
                      {batImpact}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Bowling Leaderboard Table */}
      {!isLoading && !isError && activeTab === 'bowling' && (
        <div className="overflow-x-auto rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xs">
          {bowlingRows.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">
              No bowling spells recorded yet.
            </div>
          ) : (
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-xs font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Bowler</th>
                  <th className="px-4 py-3">Team</th>
                  <th className="px-4 py-3 text-right">O</th>
                  <th className="px-4 py-3 text-right">R</th>
                  <th className="px-4 py-3 text-right">W</th>
                  <th className="px-4 py-3 text-right">Econ</th>
                  <th className="px-4 py-3 text-right">Impact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {bowlingRows.map((row, idx) => {
                  const bowlImpact = Math.round(row.wickets * 25 + Math.max(0, 9 - row.economy) * 3);
                  return (
                  <tr key={row.name} className="hover:bg-[var(--color-surface-elevated)]">
                    <td className="px-4 py-3 font-extrabold tabular-nums text-[var(--color-info-text)]">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[var(--color-text-primary)]">
                      <span>{row.name}</span>
                      {idx === 0 && (
                        <span className="ml-2 inline-flex items-center rounded-full bg-purple-500/15 px-2 py-0.5 text-[10px] font-bold text-purple-600 dark:text-purple-400">
                          Purple Cap
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block rounded bg-[var(--color-surface-elevated)] px-2 py-0.5 text-xs font-bold text-[var(--color-text-secondary)]">
                        {row.teamShortName ?? '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[var(--color-text-secondary)]">
                      {row.overs}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[var(--color-text-secondary)]">
                      {row.runsConceded}
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold tabular-nums text-[var(--color-info-text)]">
                      {row.wickets}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-[var(--color-text-primary)]">
                      {row.economy.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-[var(--color-info-text)]">
                      {bowlImpact}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Fan Prediction Leaderboard Table */}
      {!isLoading && !isError && activeTab === 'predictions' && (
        <div className="overflow-x-auto rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xs">
          {predictionRows.length === 0 ? (
            <div className="p-8 text-center">
              <img
                src="/krikbuzz-mascot.svg"
                alt=""
                width={64}
                height={64}
                className="mx-auto mb-3 h-16 w-16"
              />
              <p className="text-sm text-[var(--color-text-secondary)]">
                {scope === 'cycle'
                  ? `No settled predictions yet in Cycle ${cycleNo ?? 'current'}.`
                  : 'No settled predictions recorded yet.'}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {scope === 'cycle' && (overallLeaderboardQuery.data?.leaderboard.length ?? 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => setScope('overall')}
                    className="inline-flex items-center gap-1.5 rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-4 py-2 text-xs font-bold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)]"
                  >
                    View All-Time Fan Standings
                  </button>
                )}
                <Link
                  href="/match/demo#predict"
                  className="inline-flex items-center gap-1.5 rounded bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--color-primary-hover)]"
                >
                  Predict Next Over
                </Link>
              </div>
            </div>
          ) : (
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
                {predictionRows.map((row) => {
                  const isMe = user?.id === row.userId;
                  return (
                    <tr
                      key={row.userId}
                      className={
                        isMe
                          ? 'bg-[var(--color-primary-soft)] font-semibold'
                          : 'hover:bg-[var(--color-surface-elevated)]'
                      }
                    >
                      <td className="px-5 py-3.5 font-extrabold tabular-nums text-[var(--color-primary-text)]">
                        #{row.rank}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-[var(--color-text-primary)]">
                        <span>{row.name}</span>
                        {isMe && (
                          <span className="ml-2 rounded-full bg-[var(--color-primary)] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                            You
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-[var(--color-text-secondary)]">
                        {row.exactCount ?? 0}
                      </td>
                      <td className="px-5 py-3.5 text-right font-extrabold tabular-nums text-[var(--color-primary-text)]">
                        {row.points}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
