import { buildScoreProjection, formatOvers } from '@krikbuzz/cricket-domain';
import { prisma } from '../../db/client.js';
import { NotFoundError } from '../../shared/errors.js';

export interface ScorecardBatterRow {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  dismissalText: string;
}

export interface ScorecardBowlerRow {
  name: string;
  overs: string;
  maidens: number;
  runsConceded: number;
  wickets: number;
  dots: number;
  economy: number;
}

export interface SquadPlayerItem {
  name: string;
  roleLabel: string;
  batOrder: number;
}

export interface ScoringDistribution {
  dots: number;
  onesToThrees: number;
  fours: number;
  sixes: number;
  extrasBalls: number;
}

export interface FallOfWicketItem {
  wicketNo: number;
  scoreRuns: number;
  overs: string;
  batterName: string;
  wicketType: string;
}

export interface PartnershipItem {
  wicketNo: number;
  batter1Name: string;
  batter1Runs: number;
  batter1Balls: number;
  batter2Name: string;
  batter2Runs: number;
  batter2Balls: number;
  runs: number;
  balls: number;
  extras: number;
  isUnbroken: boolean;
}

export interface OverSummaryBall {
  seq: number;
  label: string;
  isLegal: boolean;
  isWicket: boolean;
  batterRuns: number;
  wideRuns: number;
  noballRuns: number;
  totalRuns: number;
}

export interface OverSummaryItem {
  overNo: number;
  bowlerName: string;
  runs: number;
  wickets: number;
  cumulativeScore: string;
  balls: OverSummaryBall[];
}

export interface InningsScorecard {
  inningsNo: number;
  status: string;
  battingTeam: { shortName: string; name: string; color: string };
  bowlingTeam: { shortName: string; name: string; color: string };
  score: ReturnType<typeof buildScoreProjection>;
  extrasBreakdown: {
    total: number;
    wides: number;
    noballs: number;
    byes: number;
    legByes: number;
    penalties: number;
  };
  batting: ScorecardBatterRow[];
  bowling: ScorecardBowlerRow[];
  yetToBat: SquadPlayerItem[];
  battingSquad: SquadPlayerItem[];
  bowlingSquad: SquadPlayerItem[];
  scoringDistribution: ScoringDistribution;
  fallOfWickets: FallOfWicketItem[];
  partnerships: PartnershipItem[];
  overSummaries: OverSummaryItem[];
}

function formatDismissal(wicketType: string | null, bowlerName: string): string {
  switch (wicketType) {
    case 'bowled':
      return `b ${bowlerName}`;
    case 'lbw':
      return `lbw b ${bowlerName}`;
    case 'caught':
      return `c field b ${bowlerName}`;
    case 'stumped':
      return `st wk b ${bowlerName}`;
    case 'run_out':
    case 'run out':
      return 'run out';
    default:
      return wicketType ? `${wicketType.replace('_', ' ')} (${bowlerName})` : `out (${bowlerName})`;
  }
}

export async function getMatchScorecard(matchId: string): Promise<{
  cycle: number;
  innings: InningsScorecard[];
}> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true, currentCycleNo: true },
  });
  if (!match) {
    throw new NotFoundError('Match not found.');
  }

  const inningsRows = await prisma.innings.findMany({
    where: { matchId, cycleNo: match.currentCycleNo },
    include: {
      battingTeam: {
        select: {
          shortName: true,
          name: true,
          color: true,
          players: {
            select: { name: true, roleLabel: true, batOrder: true },
            orderBy: { batOrder: 'asc' },
          },
        },
      },
      bowlingTeam: {
        select: {
          shortName: true,
          name: true,
          color: true,
          players: {
            select: { name: true, roleLabel: true, batOrder: true },
            orderBy: { batOrder: 'asc' },
          },
        },
      },
    },
    orderBy: { inningsNo: 'asc' },
  });

  const allBalls = await prisma.ball.findMany({
    where: { matchId, cycleNo: match.currentCycleNo },
    orderBy: { seq: 'asc' },
  });

  const inningsCards: InningsScorecard[] = inningsRows.map((inn) => {
    const balls = allBalls.filter((b) => b.inningsNo === inn.inningsNo);

    const batterMap = new Map<
      string,
      { runs: number; balls: number; fours: number; sixes: number; dismissalText: string }
    >();
    const bowlerMap = new Map<
      string,
      { legalBalls: number; runsConceded: number; wickets: number; dots: number; maidens: number }
    >();
    const bowlerOverStats = new Map<string, { bowlerName: string; legalBalls: number; runsConceded: number }>();
    const fallOfWickets: FallOfWicketItem[] = [];
    const partnerships: PartnershipItem[] = [];
    let currentPartnership: PartnershipItem | null = null;
    const overMap = new Map<number, OverSummaryItem>();

    let wides = 0;
    let noballs = 0;
    let byes = 0;
    let legByes = 0;
    let penalties = 0;
    let distDots = 0;
    let distOnesToThrees = 0;
    let distFours = 0;
    let distSixes = 0;
    let distExtrasBalls = 0;

    for (const b of balls) {
      wides += b.wideRuns;
      noballs += b.noballRuns;
      byes += b.byeRuns;
      legByes += b.legbyeRuns;
      penalties += b.penaltyRuns;

      // Ensure striker & non-striker appear in batting order
      if (!batterMap.has(b.strikerName)) {
        batterMap.set(b.strikerName, {
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          dismissalText: 'not out',
        });
      }
      if (!batterMap.has(b.nonStrikerName)) {
        batterMap.set(b.nonStrikerName, {
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          dismissalText: 'not out',
        });
      }

      const bat = batterMap.get(b.strikerName)!;
      bat.runs += b.batterRuns;
      if (b.wideRuns === 0) bat.balls += 1;
      if (b.batterRuns === 4) bat.fours += 1;
      if (b.batterRuns === 6) bat.sixes += 1;

      if (!currentPartnership) {
        currentPartnership = {
          wicketNo: fallOfWickets.length + 1,
          batter1Name: b.strikerName,
          batter1Runs: 0,
          batter1Balls: 0,
          batter2Name: b.nonStrikerName,
          batter2Runs: 0,
          batter2Balls: 0,
          runs: 0,
          balls: 0,
          extras: 0,
          isUnbroken: true,
        };
      }
      currentPartnership.runs += b.totalRuns;
      if (b.isLegal) currentPartnership.balls += 1;
      currentPartnership.extras += b.totalRuns - b.batterRuns;
      if (b.strikerName === currentPartnership.batter1Name) {
        currentPartnership.batter1Runs += b.batterRuns;
        if (b.wideRuns === 0) currentPartnership.batter1Balls += 1;
      } else if (b.strikerName === currentPartnership.batter2Name) {
        currentPartnership.batter2Runs += b.batterRuns;
        if (b.wideRuns === 0) currentPartnership.batter2Balls += 1;
      }

      if (b.isWicket) {
        const outName = b.dismissedBatterName ?? b.strikerName;
        const outEntry = batterMap.get(outName);
        if (outEntry) {
          outEntry.dismissalText = formatDismissal(b.wicketType, b.bowlerName);
        }
        fallOfWickets.push({
          wicketNo: b.scoreWickets,
          scoreRuns: b.scoreRuns,
          overs: formatOvers(b.scoreLegalBalls),
          batterName: outName,
          wicketType: b.wicketType ?? 'out',
        });
        currentPartnership.isUnbroken = false;
        partnerships.push(currentPartnership);
        currentPartnership = null;
      }

      if (!bowlerMap.has(b.bowlerName)) {
        bowlerMap.set(b.bowlerName, { legalBalls: 0, runsConceded: 0, wickets: 0, dots: 0, maidens: 0 });
      }
      const bowl = bowlerMap.get(b.bowlerName)!;
      if (b.isLegal) bowl.legalBalls += 1;
      const conceded = b.batterRuns + b.wideRuns + b.noballRuns;
      bowl.runsConceded += conceded;
      if (b.isLegal && b.totalRuns === 0) bowl.dots += 1;
      if (b.isWicket && b.wicketType !== 'run_out' && b.wicketType !== 'run out') {
        bowl.wickets += 1;
      }

      const ovKey = `${b.overNo}:${b.bowlerName}`;
      const bo = bowlerOverStats.get(ovKey) ?? { bowlerName: b.bowlerName, legalBalls: 0, runsConceded: 0 };
      if (b.isLegal) bo.legalBalls += 1;
      bo.runsConceded += conceded;
      bowlerOverStats.set(ovKey, bo);

      if (!b.isLegal) {
        distExtrasBalls += 1;
      } else if (b.batterRuns === 4) {
        distFours += 1;
      } else if (b.batterRuns === 6) {
        distSixes += 1;
      } else if (b.totalRuns === 0) {
        distDots += 1;
      } else {
        distOnesToThrees += 1;
      }

      // Over-by-over summary
      let ov = overMap.get(b.overNo);
      if (!ov) {
        ov = {
          overNo: b.overNo,
          bowlerName: b.bowlerName,
          runs: 0,
          wickets: 0,
          cumulativeScore: `${b.scoreRuns}/${b.scoreWickets}`,
          balls: [],
        };
        overMap.set(b.overNo, ov);
      }
      ov.runs += b.totalRuns;
      if (b.isWicket) ov.wickets += 1;
      ov.cumulativeScore = `${b.scoreRuns}/${b.scoreWickets}`;
      ov.balls.push({
        seq: Number(b.seq),
        label: b.isWicket
          ? 'W'
          : b.wideRuns > 0
            ? `${b.totalRuns}wd`
            : b.noballRuns > 0
              ? `${b.totalRuns}nb`
              : String(b.totalRuns),
        isLegal: b.isLegal,
        isWicket: b.isWicket,
        batterRuns: b.batterRuns,
        wideRuns: b.wideRuns,
        noballRuns: b.noballRuns,
        totalRuns: b.totalRuns,
      });
    }

    const batting: ScorecardBatterRow[] = Array.from(batterMap.entries()).map(([name, st]) => ({
      name,
      runs: st.runs,
      balls: st.balls,
      fours: st.fours,
      sixes: st.sixes,
      strikeRate: st.balls > 0 ? Number(((st.runs / st.balls) * 100).toFixed(1)) : 0,
      dismissalText: st.dismissalText,
    }));

    for (const bo of bowlerOverStats.values()) {
      if (bo.legalBalls === 6 && bo.runsConceded === 0) {
        const bowl = bowlerMap.get(bo.bowlerName);
        if (bowl) bowl.maidens += 1;
      }
    }

    const bowling: ScorecardBowlerRow[] = Array.from(bowlerMap.entries()).map(([name, bw]) => ({
      name,
      overs: formatOvers(bw.legalBalls),
      maidens: bw.maidens,
      runsConceded: bw.runsConceded,
      wickets: bw.wickets,
      dots: bw.dots,
      economy: bw.legalBalls > 0 ? Number(((bw.runsConceded / bw.legalBalls) * 6).toFixed(2)) : 0,
    }));

    const yetToBat: SquadPlayerItem[] = inn.battingTeam.players
      .filter((p) => !batterMap.has(p.name))
      .map((p) => ({ name: p.name, roleLabel: p.roleLabel, batOrder: p.batOrder }));

    if (currentPartnership) {
      currentPartnership.isUnbroken = true;
      partnerships.push(currentPartnership);
    }

    const overSummaries = Array.from(overMap.values()).sort((a, b) => b.overNo - a.overNo);

    return {
      inningsNo: inn.inningsNo,
      status: inn.status,
      battingTeam: {
        shortName: inn.battingTeam.shortName,
        name: inn.battingTeam.name,
        color: inn.battingTeam.color,
      },
      bowlingTeam: {
        shortName: inn.bowlingTeam.shortName,
        name: inn.bowlingTeam.name,
        color: inn.bowlingTeam.color,
      },
      score: buildScoreProjection(inn.runs, inn.wickets, inn.legalBalls, inn.targetRuns),
      extrasBreakdown: {
        total: wides + noballs + byes + legByes + penalties,
        wides,
        noballs,
        byes,
        legByes,
        penalties,
      },
      batting,
      bowling,
      yetToBat,
      battingSquad: inn.battingTeam.players,
      bowlingSquad: inn.bowlingTeam.players,
      scoringDistribution: {
        dots: distDots,
        onesToThrees: distOnesToThrees,
        fours: distFours,
        sixes: distSixes,
        extrasBalls: distExtrasBalls,
      },
      fallOfWickets,
      partnerships,
      overSummaries,
    };
  });

  return {
    cycle: match.currentCycleNo,
    innings: inningsCards,
  };
}
