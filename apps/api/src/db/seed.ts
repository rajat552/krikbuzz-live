import argon2 from 'argon2';
import type { Prisma } from '@prisma/client';
import { prisma } from './client.js';
import { env } from '../config/env.js';
import { logger } from '../observability/logger.js';

const DEMO_SEED_LOCK_KEY = 948271n;

const EXPECTED_TEAMS = {
  MUM: {
    teamCode: 'MUM',
    name: 'Mumbai Mavericks',
    shortName: 'MUM',
    color: '#0284c7',
  },
  BLR: {
    teamCode: 'BLR',
    name: 'Bengaluru Strikers',
    shortName: 'BLR',
    color: '#dc2626',
  },
} as const;

const TEAM_A_PLAYERS = [
  { name: 'R. Sharma', roleLabel: 'batter', batOrder: 1 },
  { name: 'I. Kishan', roleLabel: 'wicketkeeper', batOrder: 2 },
  { name: 'S. Yadav', roleLabel: 'batter', batOrder: 3 },
  { name: 'T. Varma', roleLabel: 'batter', batOrder: 4 },
  { name: 'H. Pandya', roleLabel: 'all-rounder', batOrder: 5 },
  { name: 'T. David', roleLabel: 'batter', batOrder: 6 },
  { name: 'M. Nabi', roleLabel: 'all-rounder', batOrder: 7 },
  { name: 'G. Coetzee', roleLabel: 'bowler', batOrder: 8 },
  { name: 'P. Chawla', roleLabel: 'bowler', batOrder: 9 },
  { name: 'J. Bumrah', roleLabel: 'bowler', batOrder: 10 },
  { name: 'N. Thushara', roleLabel: 'bowler', batOrder: 11 },
];

const TEAM_B_PLAYERS = [
  { name: 'V. Kohli', roleLabel: 'batter', batOrder: 1 },
  { name: 'F. du Plessis', roleLabel: 'batter', batOrder: 2 },
  { name: 'W. Jacks', roleLabel: 'all-rounder', batOrder: 3 },
  { name: 'R. Patidar', roleLabel: 'batter', batOrder: 4 },
  { name: 'G. Maxwell', roleLabel: 'all-rounder', batOrder: 5 },
  { name: 'D. Karthik', roleLabel: 'wicketkeeper', batOrder: 6 },
  { name: 'M. Lomror', roleLabel: 'all-rounder', batOrder: 7 },
  { name: 'K. Sharma', roleLabel: 'bowler', batOrder: 8 },
  { name: 'M. Siraj', roleLabel: 'bowler', batOrder: 9 },
  { name: 'Y. Dayal', roleLabel: 'bowler', batOrder: 10 },
  { name: 'L. Ferguson', roleLabel: 'bowler', batOrder: 11 },
];

interface ExpectedPlayer {
  name: string;
  roleLabel: string;
  batOrder: number;
}

interface TeamMeta {
  teamCode: string;
  name: string;
  shortName: string;
  color: string;
}

interface PlayerRecord {
  id: string;
  name: string;
  roleLabel: string;
  batOrder: number;
}

interface InningsRecord {
  battingTeamId: string;
  bowlingTeamId: string;
  strikerId: string | null;
  nonStrikerId: string | null;
  bowlerId: string | null;
}

function validateTeamMetadata(team: TeamMeta, expected: TeamMeta): void {
  if (
    team.name !== expected.name ||
    team.shortName !== expected.shortName ||
    team.color !== expected.color
  ) {
    throw new Error(
      `Seed conflict: team ${expected.teamCode} metadata mismatch (expected ${expected.name}/${expected.shortName}/${expected.color})`
    );
  }
}

function validateExistingPlayers(
  teamCode: string,
  existing: ReadonlyArray<PlayerRecord>,
  expectedPlayers: ReadonlyArray<ExpectedPlayer>
): Set<number> {
  const expectedByOrder = new Map(expectedPlayers.map((p) => [p.batOrder, p]));
  const seenOrders = new Set<number>();

  for (const player of existing) {
    if (seenOrders.has(player.batOrder)) {
      throw new Error(
        `Seed conflict: team ${teamCode} has duplicate players at batOrder ${player.batOrder}`
      );
    }
    const expected = expectedByOrder.get(player.batOrder);
    if (!expected) {
      throw new Error(
        `Seed conflict: team ${teamCode} has unexpected player ${player.name} at batOrder ${player.batOrder}`
      );
    }
    if (player.name !== expected.name || player.roleLabel !== expected.roleLabel) {
      throw new Error(
        `Seed conflict: team ${teamCode} batOrder ${player.batOrder} mismatch (expected ${expected.name}/${expected.roleLabel}, got ${player.name}/${player.roleLabel})`
      );
    }
    seenOrders.add(player.batOrder);
  }

  return seenOrders;
}

function validateInningsReferences(
  innings: InningsRecord,
  teamAId: string,
  teamBId: string,
  playersA: ReadonlyArray<{ id: string }>,
  playersB: ReadonlyArray<{ id: string }>
): void {
  if (innings.battingTeamId !== teamAId || innings.bowlingTeamId !== teamBId) {
    throw new Error(
      'Seed conflict: demo cycle 1 innings 1 has unexpected batting or bowling team'
    );
  }
  if (!innings.strikerId || !innings.nonStrikerId || !innings.bowlerId) {
    throw new Error(
      'Seed conflict: demo cycle 1 innings 1 is missing required striker, non-striker, or bowler'
    );
  }
  if (innings.strikerId === innings.nonStrikerId) {
    throw new Error(
      'Seed conflict: demo cycle 1 innings 1 striker and non-striker must be different players'
    );
  }

  const mumIds = new Set(playersA.map((p) => p.id));
  const blrIds = new Set(playersB.map((p) => p.id));

  if (!mumIds.has(innings.strikerId)) {
    throw new Error('Seed conflict: demo cycle 1 innings 1 striker does not belong to MUM');
  }
  if (!mumIds.has(innings.nonStrikerId)) {
    throw new Error('Seed conflict: demo cycle 1 innings 1 non-striker does not belong to MUM');
  }
  if (!blrIds.has(innings.bowlerId)) {
    throw new Error('Seed conflict: demo cycle 1 innings 1 bowler does not belong to BLR');
  }
}

async function isDemoMatchComplete(
  db: Prisma.TransactionClient | typeof prisma
): Promise<{ complete: boolean; lastSeq: bigint }> {
  const match = await db.match.findUnique({
    where: { id: 'demo' },
    select: {
      id: true,
      lastSeq: true,
      cycles: { where: { cycleNo: 1 }, select: { id: true } },
      teams: {
        where: { teamCode: { in: ['MUM', 'BLR'] } },
        select: {
          id: true,
          teamCode: true,
          name: true,
          shortName: true,
          color: true,
          players: { select: { id: true, name: true, roleLabel: true, batOrder: true } },
        },
      },
      innings: {
        where: { cycleNo: 1, inningsNo: 1 },
        select: {
          id: true,
          battingTeamId: true,
          bowlingTeamId: true,
          strikerId: true,
          nonStrikerId: true,
          bowlerId: true,
        },
      },
      predictionWindows: {
        where: { cycleNo: 1, inningsNo: 1, overNo: { in: [1, 2] } },
        select: { overNo: true },
      },
    },
  });

  if (!match) {
    return { complete: false, lastSeq: 0n };
  }

  const teamA = match.teams.find((t) => t.teamCode === 'MUM');
  const teamB = match.teams.find((t) => t.teamCode === 'BLR');
  const innings1 = match.innings[0];

  if (teamA) validateTeamMetadata(teamA, EXPECTED_TEAMS.MUM);
  if (teamB) validateTeamMetadata(teamB, EXPECTED_TEAMS.BLR);

  const seenA = teamA ? validateExistingPlayers('MUM', teamA.players, TEAM_A_PLAYERS) : new Set<number>();
  const seenB = teamB ? validateExistingPlayers('BLR', teamB.players, TEAM_B_PLAYERS) : new Set<number>();

  const hasAllA =
    teamA !== undefined &&
    teamA.players.length === TEAM_A_PLAYERS.length &&
    seenA.size === TEAM_A_PLAYERS.length;
  const hasAllB =
    teamB !== undefined &&
    teamB.players.length === TEAM_B_PLAYERS.length &&
    seenB.size === TEAM_B_PLAYERS.length;

  if (innings1 && teamA && teamB) {
    validateInningsReferences(innings1, teamA.id, teamB.id, teamA.players, teamB.players);
  }

  const hasWindows =
    match.predictionWindows.some((w) => w.overNo === 1) &&
    match.predictionWindows.some((w) => w.overNo === 2);

  const complete =
    match.cycles.length === 1 &&
    hasAllA &&
    hasAllB &&
    innings1 !== undefined &&
    hasWindows;

  return { complete, lastSeq: match.lastSeq };
}

async function ensureTeamPlayers(
  tx: Prisma.TransactionClient,
  teamId: string,
  teamCode: string,
  expectedPlayers: ReadonlyArray<ExpectedPlayer>
) {
  const existing = await tx.player.findMany({
    where: { teamId },
    orderBy: { batOrder: 'asc' },
  });

  const seenOrders = validateExistingPlayers(teamCode, existing, expectedPlayers);
  const missing = expectedPlayers.filter((p) => !seenOrders.has(p.batOrder));

  if (missing.length > 0) {
    const created = await tx.player.createManyAndReturn({
      data: missing.map((p) => ({
        teamId,
        name: p.name,
        roleLabel: p.roleLabel,
        batOrder: p.batOrder,
      })),
    });
    existing.push(...created);
  }

  const sorted = existing.sort((a, b) => a.batOrder - b.batOrder);
  if (sorted.length !== expectedPlayers.length) {
    throw new Error(
      `Seed conflict: team ${teamCode} expected ${expectedPlayers.length} players, found ${sorted.length}`
    );
  }

  return sorted;
}

export async function seedDatabase(): Promise<void> {
  // 1. Seed admin user if configured and absent (never overwrite existing admin)
  if (env.ADMIN_BOOTSTRAP_EMAIL && env.ADMIN_BOOTSTRAP_SECRET) {
    const canonicalEmail = env.ADMIN_BOOTSTRAP_EMAIL.trim().toLowerCase();
    const existingAdmin = await prisma.user.findUnique({
      where: { email: canonicalEmail },
      select: { id: true },
    });
    if (!existingAdmin) {
      const passwordHash = await argon2.hash(env.ADMIN_BOOTSTRAP_SECRET, {
        type: argon2.argon2id,
      });
      await prisma.user.upsert({
        where: { email: canonicalEmail },
        update: {},
        create: {
          email: canonicalEmail,
          name: 'Match Admin',
          passwordHash,
          role: 'admin',
        },
      });
      logger.info({ email: canonicalEmail }, 'Seeded bootstrap admin user');
    }
  }

  // 2. Seed demo match idempotently (never reset next_seq or delete balls)
  const preCheck = await isDemoMatchComplete(prisma);
  if (preCheck.complete) {
    logger.info(
      { matchId: 'demo', lastSeq: preCheck.lastSeq.toString() },
      'Demo match already present; preserving state'
    );
    return;
  }

  const seeded = await prisma.$transaction(
    async (tx) => {
      // Serialize concurrent seed attempts across processes/containers
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(${DEMO_SEED_LOCK_KEY})::text`;

      const txCheck = await isDemoMatchComplete(tx);
      if (txCheck.complete) {
        logger.info(
          { matchId: 'demo', lastSeq: txCheck.lastSeq.toString() },
          'Demo match already present; preserving state'
        );
        return false;
      }

      const existingMatch = await tx.match.findUnique({
        where: { id: 'demo' },
        select: { id: true },
      });

      if (!existingMatch) {
        await tx.match.create({
          data: {
            id: 'demo',
            name: 'Mumbai Mavericks vs Bengaluru Strikers',
            formatOvers: env.SIMULATOR_OVERS,
            status: 'live',
            currentCycleNo: 1,
            currentInningsNo: 1,
            nextSeq: 1n,
            lastSeq: 0n,
          },
        });
      }

      await tx.matchCycle.upsert({
        where: { matchId_cycleNo: { matchId: 'demo', cycleNo: 1 } },
        update: {},
        create: {
          matchId: 'demo',
          cycleNo: 1,
          status: 'live',
        },
      });

      const teamA = await tx.team.upsert({
        where: { matchId_teamCode: { matchId: 'demo', teamCode: 'MUM' } },
        update: {},
        create: {
          matchId: 'demo',
          ...EXPECTED_TEAMS.MUM,
        },
      });
      validateTeamMetadata(teamA, EXPECTED_TEAMS.MUM);

      const teamB = await tx.team.upsert({
        where: { matchId_teamCode: { matchId: 'demo', teamCode: 'BLR' } },
        update: {},
        create: {
          matchId: 'demo',
          ...EXPECTED_TEAMS.BLR,
        },
      });
      validateTeamMetadata(teamB, EXPECTED_TEAMS.BLR);

      const playersA = await ensureTeamPlayers(tx, teamA.id, 'MUM', TEAM_A_PLAYERS);
      const playersB = await ensureTeamPlayers(tx, teamB.id, 'BLR', TEAM_B_PLAYERS);

      const existingInnings = await tx.innings.findUnique({
        where: {
          matchId_cycleNo_inningsNo: { matchId: 'demo', cycleNo: 1, inningsNo: 1 },
        },
        select: {
          id: true,
          battingTeamId: true,
          bowlingTeamId: true,
          strikerId: true,
          nonStrikerId: true,
          bowlerId: true,
        },
      });

      if (existingInnings) {
        validateInningsReferences(existingInnings, teamA.id, teamB.id, playersA, playersB);
      } else {
        const striker = playersA.find((p) => p.batOrder === 1);
        const nonStriker = playersA.find((p) => p.batOrder === 2);
        const bowler = playersB.find((p) => p.batOrder === 11);

        if (!striker || !nonStriker || !bowler) {
          throw new Error(
            'Seed conflict: missing required opening striker, non-striker, or bowler'
          );
        }

        await tx.innings.create({
          data: {
            matchId: 'demo',
            cycleNo: 1,
            inningsNo: 1,
            battingTeamId: teamA.id,
            bowlingTeamId: teamB.id,
            runs: 0,
            wickets: 0,
            legalBalls: 0,
            extras: 0,
            status: 'live',
            lastSeq: 0n,
            strikerId: striker.id,
            nonStrikerId: nonStriker.id,
            bowlerId: bowler.id,
            nextBatterOrd: 3,
          },
        });
      }

      // Open prediction windows for Over 1 and Over 2 so fans can immediately predict
      await tx.predictionWindow.createMany({
        data: [
          { matchId: 'demo', cycleNo: 1, inningsNo: 1, overNo: 1, status: 'open' },
          { matchId: 'demo', cycleNo: 1, inningsNo: 1, overNo: 2, status: 'open' },
        ],
        skipDuplicates: true,
      });

      return true;
    },
    { maxWait: 10_000, timeout: 20_000 }
  );

  if (seeded) {
    logger.info('Seeded demo match, teams, players, cycle 1, innings 1, and initial prediction windows');
  }
}

// Allow running directly via `tsx src/db/seed.ts`
const isDirectRun = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isDirectRun) {
  seedDatabase()
    .then(async () => {
      await prisma.$disconnect();
    })
    .catch(async (err) => {
      logger.error({ err }, 'Seed failed');
      await prisma.$disconnect();
      process.exit(1);
    });
}
