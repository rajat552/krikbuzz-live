import argon2 from 'argon2';
import { prisma } from './client.js';
import { env } from '../config/env.js';
import { logger } from '../observability/logger.js';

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

export async function seedDatabase(): Promise<void> {
  // 1. Seed admin user if configured and absent
  if (env.ADMIN_BOOTSTRAP_EMAIL && env.ADMIN_BOOTSTRAP_SECRET) {
    const canonicalEmail = env.ADMIN_BOOTSTRAP_EMAIL.trim().toLowerCase();
    const existingAdmin = await prisma.user.findUnique({ where: { email: canonicalEmail } });
    if (!existingAdmin) {
      const passwordHash = await argon2.hash(env.ADMIN_BOOTSTRAP_SECRET, {
        type: argon2.argon2id,
      });
      await prisma.user.create({
        data: {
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
  const existingMatch = await prisma.match.findUnique({ where: { id: 'demo' } });
  if (existingMatch) {
    logger.info({ matchId: 'demo', lastSeq: existingMatch.lastSeq.toString() }, 'Demo match already present; preserving state');
    return;
  }

  await prisma.$transaction(async (tx) => {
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

    await tx.matchCycle.create({
      data: {
        matchId: 'demo',
        cycleNo: 1,
        status: 'live',
      },
    });

    const teamA = await tx.team.create({
      data: {
        matchId: 'demo',
        teamCode: 'MUM',
        name: 'Mumbai Mavericks',
        shortName: 'MUM',
        color: '#0284c7',
      },
    });

    const teamB = await tx.team.create({
      data: {
        matchId: 'demo',
        teamCode: 'BLR',
        name: 'Bengaluru Strikers',
        shortName: 'BLR',
        color: '#dc2626',
      },
    });

    const createdA = await Promise.all(
      TEAM_A_PLAYERS.map((p) =>
        tx.player.create({
          data: { teamId: teamA.id, name: p.name, roleLabel: p.roleLabel, batOrder: p.batOrder },
        })
      )
    );

    const createdB = await Promise.all(
      TEAM_B_PLAYERS.map((p) =>
        tx.player.create({
          data: { teamId: teamB.id, name: p.name, roleLabel: p.roleLabel, batOrder: p.batOrder },
        })
      )
    );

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
        strikerId: createdA[0].id,
        nonStrikerId: createdA[1].id,
        bowlerId: createdB[createdB.length - 1].id,
        nextBatterOrd: 3,
      },
    });

    // Open prediction windows for Over 1 and Over 2 so fans can immediately predict
    await tx.predictionWindow.createMany({
      data: [
        { matchId: 'demo', cycleNo: 1, inningsNo: 1, overNo: 1, status: 'open' },
        { matchId: 'demo', cycleNo: 1, inningsNo: 1, overNo: 2, status: 'open' },
      ],
    });
  });

  logger.info('Seeded demo match, teams, players, cycle 1, innings 1, and initial prediction windows');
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
