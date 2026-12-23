import { formatOvers } from '@krikbuzz/cricket-domain';
import { prisma } from '../../db/client.js';
import { NotFoundError } from '../../shared/errors.js';

export interface BattingStatRow {
  playerId: string | null;
  name: string;
  teamShortName: string | null;
  teamColor: string | null;
  roleLabel: string | null;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
}

export interface BowlingStatRow {
  playerId: string | null;
  name: string;
  teamShortName: string | null;
  teamColor: string | null;
  roleLabel: string | null;
  legalBalls: number;
  overs: string;
  runsConceded: number;
  wickets: number;
  economy: number;
}

export interface MatchPlayerStats {
  cycle: number;
  currentCycle: {
    batting: BattingStatRow[];
    bowling: BowlingStatRow[];
  };
  overall: {
    batting: BattingStatRow[];
    bowling: BowlingStatRow[];
  };
}

async function queryBattingStats(matchId: string, cycleNo?: number): Promise<BattingStatRow[]> {
  const rows =
    cycleNo !== undefined
      ? await prisma.$queryRaw<
          Array<{
            player_id: string | null;
            name: string;
            team_short_name: string | null;
            team_color: string | null;
            role_label: string | null;
            runs: bigint;
            balls: bigint;
            fours: bigint;
            sixes: bigint;
          }>
        >`SELECT MAX(b.striker_id::text) AS player_id,
                 b.striker_name AS name,
                 MAX(t.short_name) AS team_short_name,
                 MAX(t.color) AS team_color,
                 MAX(p.role_label) AS role_label,
                 COALESCE(SUM(b.batter_runs), 0)::bigint AS runs,
                 COALESCE(SUM(CASE WHEN b.wide_runs = 0 THEN 1 ELSE 0 END), 0)::bigint AS balls,
                 COALESCE(SUM(CASE WHEN b.batter_runs = 4 THEN 1 ELSE 0 END), 0)::bigint AS fours,
                 COALESCE(SUM(CASE WHEN b.batter_runs = 6 THEN 1 ELSE 0 END), 0)::bigint AS sixes
          FROM balls b
          LEFT JOIN players p ON p.id = b.striker_id
          LEFT JOIN teams t ON t.id = p.team_id
          WHERE b.match_id = ${matchId} AND b.cycle_no = ${cycleNo}
          GROUP BY b.striker_name
          ORDER BY runs DESC, balls ASC, b.striker_name ASC
          LIMIT 25`
      : await prisma.$queryRaw<
          Array<{
            player_id: string | null;
            name: string;
            team_short_name: string | null;
            team_color: string | null;
            role_label: string | null;
            runs: bigint;
            balls: bigint;
            fours: bigint;
            sixes: bigint;
          }>
        >`SELECT MAX(b.striker_id::text) AS player_id,
                 b.striker_name AS name,
                 MAX(t.short_name) AS team_short_name,
                 MAX(t.color) AS team_color,
                 MAX(p.role_label) AS role_label,
                 COALESCE(SUM(b.batter_runs), 0)::bigint AS runs,
                 COALESCE(SUM(CASE WHEN b.wide_runs = 0 THEN 1 ELSE 0 END), 0)::bigint AS balls,
                 COALESCE(SUM(CASE WHEN b.batter_runs = 4 THEN 1 ELSE 0 END), 0)::bigint AS fours,
                 COALESCE(SUM(CASE WHEN b.batter_runs = 6 THEN 1 ELSE 0 END), 0)::bigint AS sixes
          FROM balls b
          LEFT JOIN players p ON p.id = b.striker_id
          LEFT JOIN teams t ON t.id = p.team_id
          WHERE b.match_id = ${matchId}
          GROUP BY b.striker_name
          ORDER BY runs DESC, balls ASC, b.striker_name ASC
          LIMIT 25`;

  return rows.map((row) => {
    const runs = Number(row.runs);
    const balls = Number(row.balls);
    return {
      playerId: row.player_id,
      name: row.name,
      teamShortName: row.team_short_name,
      teamColor: row.team_color,
      roleLabel: row.role_label,
      runs,
      balls,
      fours: Number(row.fours),
      sixes: Number(row.sixes),
      strikeRate: balls > 0 ? Number(((runs / balls) * 100).toFixed(1)) : 0,
    };
  });
}

async function queryBowlingStats(matchId: string, cycleNo?: number): Promise<BowlingStatRow[]> {
  const rows =
    cycleNo !== undefined
      ? await prisma.$queryRaw<
          Array<{
            player_id: string | null;
            name: string;
            team_short_name: string | null;
            team_color: string | null;
            role_label: string | null;
            legal_balls: bigint;
            runs_conceded: bigint;
            wickets: bigint;
          }>
        >`SELECT MAX(b.bowler_id::text) AS player_id,
                 b.bowler_name AS name,
                 MAX(t.short_name) AS team_short_name,
                 MAX(t.color) AS team_color,
                 MAX(p.role_label) AS role_label,
                 COALESCE(SUM(CASE WHEN b.is_legal THEN 1 ELSE 0 END), 0)::bigint AS legal_balls,
                 COALESCE(SUM(b.batter_runs + b.wide_runs + b.noball_runs), 0)::bigint AS runs_conceded,
                 COALESCE(SUM(CASE WHEN b.is_wicket AND COALESCE(b.wicket_type, '') <> 'run out' THEN 1 ELSE 0 END), 0)::bigint AS wickets
          FROM balls b
          LEFT JOIN players p ON p.id = b.bowler_id
          LEFT JOIN teams t ON t.id = p.team_id
          WHERE b.match_id = ${matchId} AND b.cycle_no = ${cycleNo}
          GROUP BY b.bowler_name
          ORDER BY wickets DESC, runs_conceded ASC, b.bowler_name ASC
          LIMIT 25`
      : await prisma.$queryRaw<
          Array<{
            player_id: string | null;
            name: string;
            team_short_name: string | null;
            team_color: string | null;
            role_label: string | null;
            legal_balls: bigint;
            runs_conceded: bigint;
            wickets: bigint;
          }>
        >`SELECT MAX(b.bowler_id::text) AS player_id,
                 b.bowler_name AS name,
                 MAX(t.short_name) AS team_short_name,
                 MAX(t.color) AS team_color,
                 MAX(p.role_label) AS role_label,
                 COALESCE(SUM(CASE WHEN b.is_legal THEN 1 ELSE 0 END), 0)::bigint AS legal_balls,
                 COALESCE(SUM(b.batter_runs + b.wide_runs + b.noball_runs), 0)::bigint AS runs_conceded,
                 COALESCE(SUM(CASE WHEN b.is_wicket AND COALESCE(b.wicket_type, '') <> 'run out' THEN 1 ELSE 0 END), 0)::bigint AS wickets
          FROM balls b
          LEFT JOIN players p ON p.id = b.bowler_id
          LEFT JOIN teams t ON t.id = p.team_id
          WHERE b.match_id = ${matchId}
          GROUP BY b.bowler_name
          ORDER BY wickets DESC, runs_conceded ASC, b.bowler_name ASC
          LIMIT 25`;

  return rows.map((row) => {
    const legalBalls = Number(row.legal_balls);
    const runsConceded = Number(row.runs_conceded);
    return {
      playerId: row.player_id,
      name: row.name,
      teamShortName: row.team_short_name,
      teamColor: row.team_color,
      roleLabel: row.role_label,
      legalBalls,
      overs: formatOvers(legalBalls),
      runsConceded,
      wickets: Number(row.wickets),
      economy: legalBalls > 0 ? Number(((runsConceded / legalBalls) * 6).toFixed(2)) : 0,
    };
  });
}

export async function getMatchPlayerStats(matchId: string): Promise<MatchPlayerStats> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true, currentCycleNo: true },
  });
  if (!match) {
    throw new NotFoundError('Match not found.');
  }

  const [cycleBatting, cycleBowling, overallBatting, overallBowling] = await Promise.all([
    queryBattingStats(matchId, match.currentCycleNo),
    queryBowlingStats(matchId, match.currentCycleNo),
    queryBattingStats(matchId),
    queryBowlingStats(matchId),
  ]);

  return {
    cycle: match.currentCycleNo,
    currentCycle: {
      batting: cycleBatting,
      bowling: cycleBowling,
    },
    overall: {
      batting: overallBatting,
      bowling: overallBowling,
    },
  };
}
