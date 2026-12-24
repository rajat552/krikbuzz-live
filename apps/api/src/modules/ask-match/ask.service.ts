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

    case 'top_bowler': {
      const rows = await prisma.$queryRaw<
        Array<{ bowler_name: string; wickets: bigint; runs_conceded: bigint; legal_balls: bigint }>
      >`SELECT bowler_name,
               COUNT(*) FILTER (WHERE is_wicket = true AND COALESCE(wicket_type, '') <> 'run_out' AND COALESCE(wicket_type, '') <> 'run out')::bigint AS wickets,
               COALESCE(SUM(batter_runs + wide_runs + noball_runs), 0)::bigint AS runs_conceded,
               COUNT(*) FILTER (WHERE is_legal = true)::bigint AS legal_balls
        FROM balls
        WHERE match_id = ${matchId}
          AND cycle_no = ${cycleNo}
          AND innings_no = ${inningsNo}
        GROUP BY bowler_name
        ORDER BY wickets DESC, runs_conceded ASC, bowler_name ASC
        LIMIT 1`;

      if (rows.length === 0) {
        factsText = `No deliveries have been bowled yet in innings ${inningsNo} of cycle ${cycleNo}.`;
      } else {
        const top = rows[0];
        const overs = formatOvers(Number(top.legal_balls));
        factsText = `The leading bowler in innings ${inningsNo} (cycle ${cycleNo}) is ${top.bowler_name} with ${Number(top.wickets)} wicket${Number(top.wickets) === 1 ? '' : 's'} for ${Number(top.runs_conceded)} runs in ${overs} overs.`;
      }
      break;
    }

    case 'partnership': {
      const innBalls = await prisma.ball.findMany({
        where: { matchId, cycleNo, inningsNo },
        orderBy: { seq: 'asc' },
        select: {
          strikerName: true,
          nonStrikerName: true,
          batterRuns: true,
          totalRuns: true,
          wideRuns: true,
          isLegal: true,
          isWicket: true,
        },
      });
      if (innBalls.length === 0) {
        factsText = `No deliveries have been bowled yet in innings ${inningsNo} of cycle ${cycleNo}.`;
        break;
      }
      let pRuns = 0;
      let pBalls = 0;
      let wicketCount = 0;
      let b1 = innBalls[0].strikerName;
      let b2 = innBalls[0].nonStrikerName;
      for (const b of innBalls) {
        if (pBalls === 0 && pRuns === 0) {
          b1 = b.strikerName;
          b2 = b.nonStrikerName;
        }
        pRuns += b.totalRuns;
        if (b.isLegal) pBalls += 1;
        if (b.isWicket) {
          wicketCount += 1;
          pRuns = 0;
          pBalls = 0;
        }
      }
      if (pBalls === 0 && pRuns === 0 && currentInnings.status === 'completed') {
        factsText = `Innings ${inningsNo} of cycle ${cycleNo} is completed at ${currentInnings.runs}/${currentInnings.wickets}.`;
      } else {
        const last = innBalls[innBalls.length - 1];
        const standPair = pRuns === 0 && pBalls === 0 ? `${b1} and ${b2}` : `${last.strikerName} and ${last.nonStrikerName}`;
        factsText = `The current ${wicketCount === 0 ? 'opening' : `wicket #${wicketCount + 1}`} partnership between ${standPair} is ${pRuns} runs off ${pBalls} legal balls (innings ${inningsNo}, cycle ${cycleNo}).`;
      }
      break;
    }

    case 'extras_boundaries': {
      const agg = await prisma.ball.aggregate({
        where: { matchId, cycleNo, inningsNo },
        _sum: {
          wideRuns: true,
          noballRuns: true,
          byeRuns: true,
          legbyeRuns: true,
          extras: true,
        },
      });
      const fours = await prisma.ball.count({
        where: { matchId, cycleNo, inningsNo, batterRuns: 4 },
      });
      const sixes = await prisma.ball.count({
        where: { matchId, cycleNo, inningsNo, batterRuns: 6 },
      });
      factsText = `In innings ${inningsNo} (cycle ${cycleNo}), ${currentInnings.battingTeam.name} have ${agg._sum.extras ?? 0} extras (wides ${agg._sum.wideRuns ?? 0}, no-balls ${agg._sum.noballRuns ?? 0}, byes ${agg._sum.byeRuns ?? 0}, leg-byes ${agg._sum.legbyeRuns ?? 0}) and have hit ${fours} fours and ${sixes} sixes.`;
      break;
    }

    case 'recent_over': {
      const latestBall = await prisma.ball.findFirst({
        where: { matchId, cycleNo, inningsNo },
        orderBy: { seq: 'desc' },
        select: { overNo: true },
      });
      if (!latestBall) {
        factsText = `No overs have been bowled yet in innings ${inningsNo} of cycle ${cycleNo}.`;
        break;
      }
      const overBalls = await prisma.ball.findMany({
        where: { matchId, cycleNo, inningsNo, overNo: latestBall.overNo },
        orderBy: { seq: 'asc' },
      });
      const runs = overBalls.reduce((sum, b) => sum + b.totalRuns, 0);
      const wkts = overBalls.filter((b) => b.isWicket).length;
      const bowlerName = overBalls[0]?.bowlerName ?? 'the bowler';
      factsText = `In over ${latestBall.overNo} (bowled by ${bowlerName}), ${runs} runs were scored and ${wkts} wicket${wkts === 1 ? '' : 's'} fell across ${overBalls.length} deliveries (innings ${inningsNo}, cycle ${cycleNo}).`;
      break;
    }

    case 'chase_status': {
      const totalBalls = match.formatOvers * 6;
      const ballsRemaining = Math.max(0, totalBalls - currentInnings.legalBalls);
      if (inningsNo === 1 || !currentInnings.targetRuns) {
        const overs = formatOvers(currentInnings.legalBalls);
        const rr = calculateRunRate(currentInnings.runs, currentInnings.legalBalls);
        factsText = `${currentInnings.battingTeam.name} are batting first in innings 1 (${currentInnings.runs}/${currentInnings.wickets} in ${overs} overs, CRR ${rr}), with ${ballsRemaining} legal balls remaining—no target has been set yet.`;
      } else {
        const needed = Math.max(0, currentInnings.targetRuns - currentInnings.runs);
        const rrr = ballsRemaining > 0 ? Number(((needed * 6) / ballsRemaining).toFixed(2)) : 0;
        factsText = `${currentInnings.battingTeam.name} are chasing ${currentInnings.targetRuns} and need ${needed} more run${needed === 1 ? '' : 's'} from ${ballsRemaining} legal balls (required run rate ${rrr}).`;
      }
      break;
    }

    case 'unsupported':
    default: {
      factsText =
        'I can only answer questions about stored match data (current score, overs, run rate, target/RRR, wickets, top scorer, top bowler, partnership, extras/boundaries, batter/bowler stats, and over runs). That information is not available in the match database.';
      break;
    }
  }

  const answer = await provider.phraseGroundedAnswer({ question, factsText });
  return { answer };
}
