'use client';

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
      wickets: ov.wickets,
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
  const maxOverRuns = Math.max(12, ...oversAsc.map((o) => o.runs));
  const phases = computePhases(activeInnings);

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

  const wormPoint = (overNo: number, runs: number) => {
    const x = 34 + ((overNo / maxOvers) * 410);
    const y = 148 - ((runs / maxWormRuns) * 124);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };

  return (
    <div className="mt-4 space-y-5">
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

      {/* Manhattan Chart (Over-by-Over Runs + Wicket Markers) */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-primary)]">
            Manhattan · Runs Per Over ({activeInnings.battingTeam.shortName})
          </h3>
          <span className="text-[11px] text-[var(--color-text-muted)]">Red dot = wicket(s)</span>
        </div>
        {oversAsc.length === 0 ? (
          <p className="rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] py-6 text-center text-xs text-[var(--color-text-muted)]">
            No overs bowled yet for Manhattan chart.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3">
            <svg
              viewBox="0 0 460 170"
              className="h-40 w-full min-w-[360px]"
              role="img"
              aria-label={`Manhattan bar chart showing runs per over for ${activeInnings.battingTeam.name}`}
            >
              {/* Baseline */}
              <line x1="28" y1="145" x2="450" y2="145" stroke="#D8D1C7" strokeWidth="1" />
              <line x1="28" y1="85" x2="450" y2="85" stroke="#ECE6DD" strokeDasharray="3 3" strokeWidth="1" />
              <text x="4" y="148" fontSize="9" fill="#78716C">0</text>
              <text x="4" y="88" fontSize="9" fill="#78716C">{Math.round(maxOverRuns / 2)}</text>
              <text x="4" y="28" fontSize="9" fill="#78716C">{maxOverRuns}</text>

              {oversAsc.map((ov, idx) => {
                const slotW = 415 / Math.max(oversAsc.length, 6);
                const barW = Math.min(18, Math.max(8, slotW - 4));
                const x = 32 + idx * slotW;
                const barH = Math.max(2, (ov.runs / maxOverRuns) * 116);
                const y = 145 - barH;
                return (
                  <g key={ov.overNo}>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx="2"
                      fill={ov.wickets > 0 ? '#8B1E24' : '#0F5E6E'}
                    />
                    {ov.wickets > 0 && (
                      <circle cx={x + barW / 2} cy={Math.max(10, y - 6)} r="3.5" fill="#DC2626" />
                    )}
                    <text
                      x={x + barW / 2}
                      y="159"
                      textAnchor="middle"
                      fontSize="9"
                      fill="#57534E"
                    >
                      {ov.overNo}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>

      {/* Worm Chart (Cumulative Runs Comparison) */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-secondary)]">
            Worm Chart · Cumulative Runs
          </h3>
          <div className="flex items-center gap-3 text-[11px] font-semibold">
            {inn1 && (
              <span className="inline-flex items-center gap-1 text-[var(--color-primary)]">
                <span className="inline-block h-2 w-2 rounded-full bg-[var(--color-primary)]" />
                {inn1.battingTeam.shortName} (Inn 1)
              </span>
            )}
            {inn2 && (
              <span className="inline-flex items-center gap-1 text-[var(--color-info)]">
                <span className="inline-block h-2 w-2 rounded-full bg-[var(--color-info)]" />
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
              <line x1="34" y1="148" x2="448" y2="148" stroke="#D8D1C7" strokeWidth="1" />
              <line x1="34" y1="86" x2="448" y2="86" stroke="#ECE6DD" strokeDasharray="3 3" strokeWidth="1" />
              <text x="4" y="151" fontSize="9" fill="#78716C">0</text>
              <text x="4" y="89" fontSize="9" fill="#78716C">{Math.round(maxWormRuns / 2)}</text>
              <text x="4" y="27" fontSize="9" fill="#78716C">{maxWormRuns}</text>

              {s1.length > 0 && (
                <polyline
                  fill="none"
                  stroke="#8B1E24"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={`34,148 ${s1.map((p) => wormPoint(p.overNo, p.runs)).join(' ')}`}
                />
              )}
              {s2.length > 0 && (
                <polyline
                  fill="none"
                  stroke="#0F5E6E"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={`34,148 ${s2.map((p) => wormPoint(p.overNo, p.runs)).join(' ')}`}
                />
              )}
              <text x="34" y="163" fontSize="9" fill="#57534E">0 ov</text>
              <text x="430" y="163" fontSize="9" fill="#57534E">{maxOvers} ov</text>
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}
