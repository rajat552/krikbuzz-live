import { formatOvers, calculateRunRate } from '@krikbuzz/cricket-domain';
import { prisma } from '../../db/client.js';
import { NotFoundError } from '../../shared/errors.js';
import { getAIProvider } from '../ai/ai-provider.js';

export async function askMatchQuestion(
  matchId: string,
  question: string
): Promise<{ answer: string }> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      teams: {
        include: { players: { select: { id: true, name: true } } },
      },
    },
  });

  if (!match) {
    throw new NotFoundError('Match not found.');
  }

  const allPlayers = match.teams.flatMap((t) => t.players);
  const knownPlayerNames = allPlayers.map((p) => p.name);

  const provider = getAIProvider();
  const parsed = await provider.classifyQuestion(question, knownPlayerNames);

  const cycleNo = match.currentCycleNo;
  const inningsNo = parsed.inningsNo ?? match.currentInningsNo;

  const currentInnings = await prisma.innings.findUnique({
    where: {
      matchId_cycleNo_inningsNo: {
        matchId,
        cycleNo,
        inningsNo,
      },
    },
    include: {
      battingTeam: { select: { name: true, shortName: true } },
      bowlingTeam: { select: { name: true, shortName: true } },
    },
  });

  if (!currentInnings) {
    return {
      answer: `I cannot answer that because innings ${inningsNo} of cycle ${cycleNo} has not started yet.`,
    };
  }

  let factsText: string;

  switch (parsed.intent) {
    case 'current_score': {
      const overs = formatOvers(currentInnings.legalBalls);
      const rr = calculateRunRate(currentInnings.runs, currentInnings.legalBalls);
      const targetPart = currentInnings.targetRuns
        ? ` Target is ${currentInnings.targetRuns}.`
        : '';
      factsText = `${currentInnings.battingTeam.name} are ${currentInnings.runs}/${currentInnings.wickets} in ${overs} overs (run rate ${rr}) in innings ${inningsNo} of cycle ${cycleNo}.${targetPart}`;
      break;
    }

    case 'total_wickets': {
      const overs = formatOvers(currentInnings.legalBalls);
      factsText = `${currentInnings.battingTeam.name} have lost ${currentInnings.wickets} wicket${currentInnings.wickets === 1 ? '' : 's'} in ${overs} overs (innings ${inningsNo}, cycle ${cycleNo}).`;
      break;
    }

    case 'top_scorer': {
      const rows = await prisma.$queryRaw<
        Array<{ striker_name: string; runs: bigint; balls: bigint }>
      >`SELECT striker_name,
               SUM(batter_runs)::bigint AS runs,
               COUNT(*) FILTER (WHERE wide_runs = 0)::bigint AS balls
        FROM balls
        WHERE match_id = ${matchId}
          AND cycle_no = ${cycleNo}
          AND innings_no = ${inningsNo}
        GROUP BY striker_name
        ORDER BY runs DESC, balls ASC, striker_name ASC
        LIMIT 3`;

      if (rows.length === 0) {
        factsText = `No deliveries have been bowled yet in innings ${inningsNo} of cycle ${cycleNo}.`;
      } else {
        const top = rows[0];
        factsText = `The top scorer in innings ${inningsNo} (cycle ${cycleNo}) is ${top.striker_name} with ${Number(top.runs)} runs off ${Number(top.balls)} balls.`;
      }
      break;
    }

    case 'batter_stats': {
      if (!parsed.playerName) {
        factsText =
          'I could not identify which batter you are asking about from the current match squads.';
        break;
      }
      const rows = await prisma.$queryRaw<
        Array<{
          runs: bigint;
          balls: bigint;
          fours: bigint;
          sixes: bigint;
        }>
      >`SELECT COALESCE(SUM(batter_runs), 0)::bigint AS runs,
               COUNT(*) FILTER (WHERE wide_runs = 0)::bigint AS balls,
               COUNT(*) FILTER (WHERE batter_runs = 4)::bigint AS fours,
               COUNT(*) FILTER (WHERE batter_runs = 6)::bigint AS sixes
        FROM balls
        WHERE match_id = ${matchId}
          AND cycle_no = ${cycleNo}
          AND striker_name = ${parsed.playerName}`;

      const stat = rows[0];
      if (!stat || Number(stat.balls) === 0) {
        factsText = `${parsed.playerName} has not faced a ball yet in cycle ${cycleNo}.`;
      } else {
        factsText = `In cycle ${cycleNo}, ${parsed.playerName} has scored ${Number(stat.runs)} runs off ${Number(stat.balls)} balls (${Number(stat.fours)} fours, ${Number(stat.sixes)} sixes).`;
      }
      break;
    }

    case 'bowler_stats': {
      if (!parsed.playerName) {
        factsText =
          'I could not identify which bowler you are asking about from the current match squads.';
        break;
      }
      const rows = await prisma.$queryRaw<
        Array<{
          runs_conceded: bigint;
          legal_balls: bigint;
          wickets: bigint;
        }>
      >`SELECT COALESCE(SUM(batter_runs + wide_runs + noball_runs), 0)::bigint AS runs_conceded,
               COUNT(*) FILTER (WHERE is_legal = true)::bigint AS legal_balls,
               COUNT(*) FILTER (WHERE is_wicket = true AND wicket_type <> 'run_out')::bigint AS wickets
        FROM balls
        WHERE match_id = ${matchId}
          AND cycle_no = ${cycleNo}
          AND bowler_name = ${parsed.playerName}`;

      const stat = rows[0];
      if (!stat || Number(stat.legal_balls) === 0) {
        factsText = `${parsed.playerName} has not bowled a legal delivery yet in cycle ${cycleNo}.`;
      } else {
        const overs = formatOvers(Number(stat.legal_balls));
        factsText = `In cycle ${cycleNo}, ${parsed.playerName} has bowled ${overs} overs, conceded ${Number(stat.runs_conceded)} runs, and taken ${Number(stat.wickets)} wicket${Number(stat.wickets) === 1 ? '' : 's'}.`;
      }
      break;
    }

    case 'over_runs': {
      if (!parsed.overNo) {
        factsText = 'Please specify a valid over number to look up over runs.';
        break;
      }
      const agg = await prisma.ball.aggregate({
        where: {
          matchId,
          cycleNo,
          inningsNo,
          overNo: parsed.overNo,
        },
        _sum: { totalRuns: true },
        _count: { id: true },
      });
      if (agg._count.id === 0) {
        factsText = `Over ${parsed.overNo} has not been bowled yet in innings ${inningsNo} of cycle ${cycleNo}.`;
      } else {
        factsText = `In over ${parsed.overNo} of innings ${inningsNo} (cycle ${cycleNo}), ${agg._sum.totalRuns ?? 0} runs were scored across ${agg._count.id} deliveries.`;
      }
      break;
    }

    case 'unsupported':
    default: {
      factsText =
        'I can only answer questions about stored match data (current score, overs, run rate, wickets, top scorer, batter/bowler stats, and over runs). That information is not available in the match database.';
      break;
    }
  }

  const answer = await provider.phraseGroundedAnswer({ question, factsText });
  return { answer };
}
