'use client';

import { useState } from 'react';
import type { InningsScorecardDto } from '@/lib/api-client';

interface MatchAnalyticsProps {
  inningsList: InningsScorecardDto[];
  activeInnings: InningsScorecardDto;
}

function getCumulativeSeries(inn: InningsScorecardDto) {
  const asc = [...inn.overSummaries].sort((a, b) => a.overNo - b.overNo);
  return asc.map((ov) => {
    const [runsPart] = ov.cumulativeScore.split('/');
    return {
      overNo: ov.overNo,
      runs: Number(runsPart) || 0,
      overRuns: ov.runs,
      wickets: ov.wickets,
      bowlerName: ov.bowlerName,
    };
  });
}

function computePhases(inn: InningsScorecardDto) {
  const asc = [...inn.overSummaries].sort((a, b) => a.overNo - b.overNo);
  const phases = [
    { label: 'Powerplay (1-6)', min: 1, max: 6, runs: 0, wickets: 0, overs: 0 },
    { label: 'Middle (7-15)', min: 7, max: 15, runs: 0, wickets: 0, overs: 0 },
    { label: 'Death (16-20)', min: 16, max: 20, runs: 0, wickets: 0, overs: 0 },
  ];
  for (const ov of asc) {
    const p = phases.find((ph) => ov.overNo >= ph.min && ov.overNo <= ph.max);
    if (p) {
      p.runs += ov.runs;
      p.wickets += ov.wickets;
      p.overs += 1;
    }
  }
  return phases;
}

export function MatchAnalytics({ inningsList, activeInnings }: MatchAnalyticsProps) {
  const oversAsc = [...activeInnings.overSummaries].sort((a, b) => a.overNo - b.overNo);
  const [selectedOverNo, setSelectedOverNo] = useState<number | null>(null);

  const maxOverRuns = Math.max(12, ...oversAsc.map((o) => o.runs));
  const phases = computePhases(activeInnings);

  const inspectedOver =
    oversAsc.find((o) => o.overNo === selectedOverNo) ?? oversAsc[oversAsc.length - 1] ?? null;

  // Worm chart data across up to 2 innings
  const inn1 = inningsList.find((i) => i.inningsNo === 1);
  const inn2 = inningsList.find((i) => i.inningsNo === 2);
  const s1 = inn1 ? getCumulativeSeries(inn1) : [];
  const s2 = inn2 ? getCumulativeSeries(inn2) : [];
  const maxWormRuns = Math.max(
    40,
    ...s1.map((p) => p.runs),
    ...s2.map((p) => p.runs)
  );
  const maxOvers = Math.max(10, ...s1.map((p) => p.overNo), ...s2.map((p) => p.overNo));

  const wormCoord = (overNo: number, runs: number) => ({
    x: 34 + (overNo / maxOvers) * 410,
    y: 148 - (runs / maxWormRuns) * 124,
  });

  const dist = activeInnings.scoringDistribution;
  const distTotal = dist
    ? dist.dots + dist.onesToThrees + dist.fours + dist.sixes + dist.extrasBalls
    : 0;

  // Deterministic live chase win probability when 2nd innings is active
  const chaseWinProb = (() => {
    if (!inn1 || !inn2 || inn1.score.runs <= 0) return null;
    const target = inn1.score.runs + 1;
    const scored = inn2.score.runs;
    const wicketsDown = inn2.score.wickets;
    const wicketsLeft = Math.max(0, 10 - wicketsDown);
    const [ovPart, ballPart] = String(inn2.score.overs).split('.');
    const ballsBowled = (Number(ovPart) || 0) * 6 + (Number(ballPart) || 0);
    const totalBalls = Math.max(ballsBowled, maxOvers * 6);
    const ballsRemaining = Math.max(0, totalBalls - ballsBowled);

    let chaserPct = 50;
    if (scored >= target) {
      chaserPct = 100;
    } else if (wicketsLeft === 0 || ballsRemaining === 0) {
      chaserPct = 0;
    } else {
      const runsNeeded = target - scored;
      const rrr = (runsNeeded / ballsRemaining) * 6;
      const crr = inn2.score.runRate || (ballsBowled > 0 ? (scored / ballsBowled) * 6 : 8);
      const rateEdge = (crr - rrr) * 6.5;
      const wicketEdge = (wicketsLeft - 5) * 4.5;
      const raw = 50 + rateEdge + wicketEdge;
      chaserPct = Math.max(3, Math.min(97, Math.round(raw)));
    }
    return {
      chaserTeam: inn2.battingTeam.shortName,
      chaserColor: inn2.battingTeam.color || '#0F5E6E',
      defenderTeam: inn1.battingTeam.shortName,
      defenderColor: inn1.battingTeam.color || '#8B1E24',
      chaserPct,
      defenderPct: 100 - chaserPct,
      target,
      runsNeeded: Math.max(0, target - scored),
      ballsRemaining,
    };
  })();

  return (
    <div className="mt-4 space-y-5">
      {/* Live Chase Win Probability */}
      {chaseWinProb && (
        <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <h3 className="font-extrabold uppercase tracking-wider text-[var(--color-primary-text)]">
              Live Win Probability
            </h3>
            <span className="text-[11px] tabular-nums text-[var(--color-text-secondary)]">
              Target {chaseWinProb.target} · Need {chaseWinProb.runsNeeded} off {chaseWinProb.ballsRemaining}b
            </span>
          </div>
          <div className="mt-2.5 flex items-center justify-between text-xs font-extrabold tabular-nums">
            <span style={{ color: chaseWinProb.chaserColor }}>
              {chaseWinProb.chaserTeam} {chaseWinProb.chaserPct}%
            </span>
            <span style={{ color: chaseWinProb.defenderColor }}>
              {chaseWinProb.defenderTeam} {chaseWinProb.defenderPct}%
            </span>
          </div>
          <div
            className="mt-1.5 flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--color-surface)]"
            role="img"
            aria-label={`Win probability: ${chaseWinProb.chaserTeam} ${chaseWinProb.chaserPct} percent, ${chaseWinProb.defenderTeam} ${chaseWinProb.defenderPct} percent`}
          >
            <div
              className="h-full transition-all duration-500"
              style={{ width: `${chaseWinProb.chaserPct}%`, backgroundColor: chaseWinProb.chaserColor }}
            />
            <div
              className="h-full transition-all duration-500"
              style={{ width: `${chaseWinProb.defenderPct}%`, backgroundColor: chaseWinProb.defenderColor }}
            />
          </div>
        </div>
      )}

      {/* Phase Breakdown */}
      <div>
        <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[var(--color-primary)]">
          Phase Breakdown · {activeInnings.battingTeam.shortName} Inn {activeInnings.inningsNo}
        </h3>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {phases.map((ph) => (
            <div
              key={ph.label}
              className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3"
            >
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                {ph.label}
              </div>
              {ph.overs === 0 ? (
                <div className="mt-1 text-xs text-[var(--color-text-muted)]">Not started</div>
              ) : (
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="text-lg font-extrabold tabular-nums text-[var(--color-text-primary)]">
                    {ph.runs}/{ph.wickets}
                  </span>
                  <span className="text-[11px] tabular-nums text-[var(--color-text-secondary)]">
                    RR {(ph.runs / ph.overs).toFixed(2)}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Delivery Scoring Distribution */}
      {dist && distTotal > 0 && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-text-secondary)]">
              Delivery Outcome Breakdown ({distTotal} deliveries)
            </h3>
          </div>
          <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3 space-y-2.5">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
              <div
                style={{ width: `${(dist.dots / distTotal) * 100}%` }}
                className="bg-stone-500"
                title={`Dots: ${dist.dots}`}
              />
              <div
                style={{ width: `${(dist.onesToThrees / distTotal) * 100}%` }}
                className="bg-[#0F5E6E]"
                title={`1s-3s: ${dist.onesToThrees}`}
              />
              <div
                style={{ width: `${(dist.fours / distTotal) * 100}%` }}
                className="bg-[#C47F17]"
                title={`Fours: ${dist.fours}`}
              />
              <div
                style={{ width: `${(dist.sixes / distTotal) * 100}%` }}
                className="bg-[#8B1E24]"
                title={`Sixes: ${dist.sixes}`}
              />
              <div
                style={{ width: `${(dist.extrasBalls / distTotal) * 100}%` }}
                className="bg-amber-300"
                title={`Wides/No-balls: ${dist.extrasBalls}`}
              />
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] tabular-nums text-[var(--color-text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-stone-500" />
                Dots: <strong className="text-[var(--color-text-primary)]">{dist.dots}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#0F5E6E]" />
                1s–3s: <strong className="text-[var(--color-text-primary)]">{dist.onesToThrees}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#C47F17]" />
                4s: <strong className="text-[var(--color-text-primary)]">{dist.fours}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#8B1E24]" />
                6s: <strong className="text-[var(--color-text-primary)]">{dist.sixes}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                Wd/Nb: <strong className="text-[var(--color-text-primary)]">{dist.extrasBalls}</strong>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Manhattan Chart (Over-by-Over Runs + Wicket Markers + Tap Inspector) */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-primary-text)]">
            Manhattan · Runs Per Over ({activeInnings.battingTeam.shortName})
          </h3>
          <span className="text-[11px] text-[var(--color-text-muted)]">
            Tap a bar to inspect · Red dot = wicket(s)
          </span>
        </div>
        {oversAsc.length === 0 ? (
          <p className="rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] py-6 text-center text-xs text-[var(--color-text-muted)]">
            No overs bowled yet for Manhattan chart.
          </p>
        ) : (
          <div className="space-y-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3">
            {inspectedOver && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs">
                <span className="font-bold text-[var(--color-primary-text)]">
                  Over {inspectedOver.overNo} · {inspectedOver.bowlerName}
                </span>
                <span className="tabular-nums font-semibold text-[var(--color-text-primary)]">
                  {inspectedOver.runs} runs
                  {inspectedOver.wickets > 0 ? ` · ${inspectedOver.wickets} wkt` : ''} · Score{' '}
                  {inspectedOver.cumulativeScore}
                </span>
              </div>
            )}

            <div className="overflow-x-auto">
              <svg
                viewBox="0 0 460 170"
                className="h-40 w-full min-w-[360px]"
                role="img"
                aria-label={`Manhattan bar chart showing runs per over for ${activeInnings.battingTeam.name}`}
              >
                <line x1="28" y1="145" x2="450" y2="145" stroke="var(--color-chart-axis)" strokeWidth="1" />
                <line
                  x1="28"
                  y1="85"
                  x2="450"
                  y2="85"
                  stroke="var(--color-chart-grid)"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text x="4" y="148" fontSize="9" fill="var(--color-text-muted)">
                  0
                </text>
                <text x="4" y="88" fontSize="9" fill="var(--color-text-muted)">
                  {Math.round(maxOverRuns / 2)}
                </text>
                <text x="4" y="28" fontSize="9" fill="var(--color-text-muted)">
                  {maxOverRuns}
                </text>

                {oversAsc.map((ov, idx) => {
                  const slotW = 415 / Math.max(oversAsc.length, 6);
                  const barW = Math.min(18, Math.max(8, slotW - 4));
                  const x = 32 + idx * slotW;
                  const barH = Math.max(2, (ov.runs / maxOverRuns) * 116);
                  const y = 145 - barH;
                  const isSelected = inspectedOver?.overNo === ov.overNo;
                  return (
                    <g
                      key={ov.overNo}
                      className="cursor-pointer"
                      onClick={() => setSelectedOverNo(ov.overNo)}
                    >
                      <title>{`Over ${ov.overNo} (${ov.bowlerName}): ${ov.runs} runs, ${ov.wickets} wkt`}</title>
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={barH}
                        rx="2"
                        fill={ov.wickets > 0 ? 'var(--color-chart-bar-wicket)' : 'var(--color-chart-bar)'}
                        stroke={isSelected ? 'var(--color-text-primary)' : 'none'}
                        strokeWidth={isSelected ? '1.5' : '0'}
                      />
                      {ov.wickets > 0 && (
                        <circle
                          cx={x + barW / 2}
                          cy={Math.max(10, y - 6)}
                          r="3.5"
                          fill="var(--color-danger)"
                        />
                      )}
                      <text
                        x={x + barW / 2}
                        y="159"
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight={isSelected ? '700' : '400'}
                        fill={isSelected ? 'var(--color-primary-text)' : 'var(--color-chart-label)'}
                      >
                        {ov.overNo}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        )}
      </div>

      {/* Worm Chart (Cumulative Runs Comparison + Wicket Markers) */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-text-secondary)]">
            Worm Chart · Cumulative Runs &amp; Wickets
          </h3>
          <div className="flex items-center gap-3 text-[11px] font-semibold">
            {inn1 && (
              <span className="inline-flex items-center gap-1 text-[var(--color-primary-text)]">
                <span className="inline-block h-2 w-2 rounded-full bg-[var(--color-chart-line-1)]" />
                {inn1.battingTeam.shortName} (Inn 1)
              </span>
            )}
            {inn2 && (
              <span className="inline-flex items-center gap-1 text-[var(--color-info-text)]">
                <span className="inline-block h-2 w-2 rounded-full bg-[var(--color-chart-line-2)]" />
                {inn2.battingTeam.shortName} (Inn 2)
              </span>
            )}
          </div>
        </div>
        {s1.length === 0 ? (
          <p className="rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] py-6 text-center text-xs text-[var(--color-text-muted)]">
            Waiting for over data to plot cumulative Worm chart.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3">
            <svg
              viewBox="0 0 460 170"
              className="h-40 w-full min-w-[360px]"
              role="img"
              aria-label="Worm chart comparing cumulative runs by over across innings"
            >
              <line x1="34" y1="148" x2="448" y2="148" stroke="var(--color-chart-axis)" strokeWidth="1" />
              <line
                x1="34"
                y1="86"
                x2="448"
                y2="86"
                stroke="var(--color-chart-grid)"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text x="4" y="151" fontSize="9" fill="var(--color-text-muted)">
                0
              </text>
              <text x="4" y="89" fontSize="9" fill="var(--color-text-muted)">
                {Math.round(maxWormRuns / 2)}
              </text>
              <text x="4" y="27" fontSize="9" fill="var(--color-text-muted)">
                {maxWormRuns}
              </text>

              {s1.length > 0 && (
                <>
                  <polyline
                    fill="none"
                    stroke="var(--color-chart-line-1)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={`34,148 ${s1
                      .map((p) => {
                        const c = wormCoord(p.overNo, p.runs);
                        return `${c.x.toFixed(1)},${c.y.toFixed(1)}`;
                      })
                      .join(' ')}`}
                  />
                  {s1
                    .filter((p) => p.wickets > 0)
                    .map((p) => {
                      const c = wormCoord(p.overNo, p.runs);
                      return (
                        <circle
                          key={`w1-${p.overNo}`}
                          cx={c.x}
                          cy={c.y}
                          r="3.5"
                          fill="var(--color-chart-line-1)"
                          stroke="var(--color-surface)"
                          strokeWidth="1.2"
                        >
                          <title>{`Inn 1 Ov ${p.overNo}: ${p.runs} (${p.wickets} wkt)`}</title>
                        </circle>
                      );
                    })}
                </>
              )}
              {s2.length > 0 && (
                <>
                  <polyline
                    fill="none"
                    stroke="var(--color-chart-line-2)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={`34,148 ${s2
                      .map((p) => {
                        const c = wormCoord(p.overNo, p.runs);
                        return `${c.x.toFixed(1)},${c.y.toFixed(1)}`;
                      })
                      .join(' ')}`}
                  />
                  {s2
                    .filter((p) => p.wickets > 0)
                    .map((p) => {
                      const c = wormCoord(p.overNo, p.runs);
                      return (
                        <circle
                          key={`w2-${p.overNo}`}
                          cx={c.x}
                          cy={c.y}
                          r="3.5"
                          fill="var(--color-chart-line-2)"
                          stroke="var(--color-surface)"
                          strokeWidth="1.2"
                        >
                          <title>{`Inn 2 Ov ${p.overNo}: ${p.runs} (${p.wickets} wkt)`}</title>
                        </circle>
                      );
                    })}
                </>
              )}
              <text x="34" y="163" fontSize="9" fill="var(--color-chart-label)">
                0 ov
              </text>
              <text x="430" y="163" fontSize="9" fill="var(--color-chart-label)">
                {maxOvers} ov
              </text>
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}
