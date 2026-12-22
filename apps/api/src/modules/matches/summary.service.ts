import { formatOvers } from '@krikbuzz/cricket-domain';
import { prisma } from '../../db/client.js';

export interface InningsHighlightSummary {
  cycle: number;
  innings: number;
  battingTeam: string;
  scoreText: string;
  highlights: [string, string, string];
  createdAt: string;
}

/**
 * Builds a deterministic 3-highlight innings summary grounded strictly in stored DB rows.
 */
export async function buildInningsSummary(
  matchId: string,
  cycleNo: number,
  inningsNo: number
): Promise<InningsHighlightSummary | null> {
  const innings = await prisma.innings.findUnique({
    where: {
      matchId_cycleNo_inningsNo: { matchId, cycleNo, inningsNo },
    },
    include: {
      battingTeam: { select: { name: true, shortName: true } },
    },
  });

  if (!innings) return null;

  const overs = formatOvers(innings.legalBalls);
  const scoreText = `${innings.runs}/${innings.wickets} (${overs} ov)`;

  const topBatters = await prisma.$queryRaw<
    Array<{ striker_name: string; runs: bigint; balls: bigint }>
  >`SELECT striker_name,
           SUM(batter_runs)::bigint AS runs,
           COUNT(*) FILTER (WHERE wide_runs = 0)::bigint AS balls
    FROM balls
    WHERE match_id = ${matchId} AND cycle_no = ${cycleNo} AND innings_no = ${inningsNo}
    GROUP BY striker_name
    ORDER BY runs DESC, balls ASC
    LIMIT 1`;

  const topBowlers = await prisma.$queryRaw<
    Array<{ bowler_name: string; wickets: bigint; runs_conceded: bigint }>
  >`SELECT bowler_name,
           COUNT(*) FILTER (WHERE is_wicket = true AND wicket_type <> 'run_out')::bigint AS wickets,
           COALESCE(SUM(batter_runs + wide_runs + noball_runs), 0)::bigint AS runs_conceded
    FROM balls
    WHERE match_id = ${matchId} AND cycle_no = ${cycleNo} AND innings_no = ${inningsNo}
    GROUP BY bowler_name
    ORDER BY wickets DESC, runs_conceded ASC
    LIMIT 1`;

  const boundaryStats = await prisma.$queryRaw<
    Array<{ fours: bigint; sixes: bigint }>
  >`SELECT COUNT(*) FILTER (WHERE batter_runs = 4)::bigint AS fours,
           COUNT(*) FILTER (WHERE batter_runs = 6)::bigint AS sixes
    FROM balls
    WHERE match_id = ${matchId} AND cycle_no = ${cycleNo} AND innings_no = ${inningsNo}`;

  const h1 = `${innings.battingTeam.name} posted ${scoreText} in innings ${inningsNo} (cycle ${cycleNo}).`;
  const h2 = topBatters[0]
    ? `Top batter: ${topBatters[0].striker_name} scored ${Number(topBatters[0].runs)} runs off ${Number(topBatters[0].balls)} balls.`
    : `No batter deliveries recorded in this innings.`;
  const bStat = boundaryStats[0];
  const h3 = topBowlers[0]
    ? `Best bowler: ${topBowlers[0].bowler_name} took ${Number(topBowlers[0].wickets)} wicket(s) for ${Number(topBowlers[0].runs_conceded)} runs (${Number(bStat?.fours ?? 0n)} fours, ${Number(bStat?.sixes ?? 0n)} sixes hit).`
    : `Innings boundary tally: ${Number(bStat?.fours ?? 0n)} fours and ${Number(bStat?.sixes ?? 0n)} sixes.`;

  return {
    cycle: cycleNo,
    innings: inningsNo,
    battingTeam: innings.battingTeam.name,
    scoreText,
    highlights: [h1, h2, h3],
    createdAt: (innings.completedAt ?? new Date()).toISOString(),
  };
}

export async function getLatestCompletedInningsSummary(
  matchId: string
): Promise<InningsHighlightSummary | null> {
  const latestCompleted = await prisma.innings.findFirst({
    where: { matchId, status: 'completed' },
    orderBy: [{ cycleNo: 'desc' }, { inningsNo: 'desc' }],
    select: { cycleNo: true, inningsNo: true },
  });

  if (!latestCompleted) return null;
  return buildInningsSummary(matchId, latestCompleted.cycleNo, latestCompleted.inningsNo);
}
