import { Router } from 'express';
import { buildScoreProjection } from '@krikbuzz/cricket-domain';
import { prisma } from '../../db/client.js';
import { authenticate } from '../../middleware/authenticate.js';
import { authorizeRole } from '../../middleware/authorize-role.js';
import { NotFoundError, ValidationError } from '../../shared/errors.js';
import { serializeBallFrame } from './ball-serializer.js';
import { getMatchPlayerStats } from './player-stats.service.js';
import { getMatchScorecard } from './scorecard.service.js';
import { getLatestCompletedInningsSummary } from './summary.service.js';
import { matchSimulator } from '../simulator/simulator.service.js';

export const matchesRouter = Router();

matchesRouter.get('/matches', async (_req, res, next) => {
  try {
    const matches = await prisma.match.findMany({
      include: {
        teams: { select: { id: true, teamCode: true, name: true, shortName: true, color: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    const result = await Promise.all(
      matches.map(async (m) => {
        const currentInnings = await prisma.innings.findUnique({
          where: {
            matchId_cycleNo_inningsNo: {
              matchId: m.id,
              cycleNo: m.currentCycleNo,
              inningsNo: m.currentInningsNo,
            },
          },
          include: {
            battingTeam: { select: { id: true, teamCode: true, name: true, shortName: true, color: true } },
            bowlingTeam: { select: { id: true, teamCode: true, name: true, shortName: true, color: true } },
          },
        });

        return {
          id: m.id,
          name: m.name,
          formatOvers: m.formatOvers,
          status: m.status,
          currentCycle: m.currentCycleNo,
          currentInnings: m.currentInningsNo,
          lastSeq: Number(m.lastSeq),
          teams: m.teams,
          battingTeam: currentInnings?.battingTeam ?? null,
          bowlingTeam: currentInnings?.bowlingTeam ?? null,
          score: currentInnings
            ? buildScoreProjection(
                currentInnings.runs,
                currentInnings.wickets,
                currentInnings.legalBalls,
                currentInnings.targetRuns
              )
            : buildScoreProjection(0, 0, 0, null),
        };
      })
    );

    res.status(200).json({ matches: result });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/matches/:id', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: {
        teams: {
          include: { players: { orderBy: { batOrder: 'asc' } } },
        },
      },
    });
    if (!match) {
      throw new NotFoundError('Match not found.');
    }

    const currentInnings = await prisma.innings.findUnique({
      where: {
        matchId_cycleNo_inningsNo: {
          matchId: match.id,
          cycleNo: match.currentCycleNo,
          inningsNo: match.currentInningsNo,
        },
      },
      include: {
        battingTeam: { select: { id: true, teamCode: true, name: true, shortName: true, color: true } },
        bowlingTeam: { select: { id: true, teamCode: true, name: true, shortName: true, color: true } },
      },
    });

    const allPlayers = match.teams.flatMap((t) => t.players);
    const striker = allPlayers.find((p) => p.id === currentInnings?.strikerId) ?? null;
    const nonStriker = allPlayers.find((p) => p.id === currentInnings?.nonStrikerId) ?? null;
    const bowler = allPlayers.find((p) => p.id === currentInnings?.bowlerId) ?? null;

    res.status(200).json({
      match: {
        id: match.id,
        name: match.name,
        formatOvers: match.formatOvers,
        status: match.status,
        currentCycle: match.currentCycleNo,
        currentInnings: match.currentInningsNo,
        lastSeq: Number(match.lastSeq),
        teams: match.teams.map((t) => ({
          id: t.id,
          teamCode: t.teamCode,
          name: t.name,
          shortName: t.shortName,
          color: t.color,
        })),
        battingTeam: currentInnings?.battingTeam ?? null,
        bowlingTeam: currentInnings?.bowlingTeam ?? null,
        striker: striker ? { id: striker.id, name: striker.name } : null,
        nonStriker: nonStriker ? { id: nonStriker.id, name: nonStriker.name } : null,
        bowler: bowler ? { id: bowler.id, name: bowler.name } : null,
        score: currentInnings
          ? buildScoreProjection(
              currentInnings.runs,
              currentInnings.wickets,
              currentInnings.legalBalls,
              currentInnings.targetRuns
            )
          : buildScoreProjection(0, 0, 0, null),
      },
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/matches/:id/balls', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const sinceRaw = req.query.since !== undefined ? String(req.query.since) : '0';

    if (!/^\d+$/.test(sinceRaw)) {
      throw new ValidationError('Query parameter "since" must be a non-negative integer.');
    }
    const since = Number(sinceRaw);
    if (!Number.isSafeInteger(since) || since < 0) {
      throw new ValidationError('Query parameter "since" is out of safe integer bounds.');
    }

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { id: true },
    });
    if (!match) {
      throw new NotFoundError('Match not found.');
    }

    const balls = await prisma.ball.findMany({
      where: {
        matchId,
        seq: { gt: BigInt(since) },
      },
      orderBy: { seq: 'asc' },
    });

    res.status(200).json({
      balls: balls.map(serializeBallFrame),
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/matches/:id/commentaries', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { id: true, lastSeq: true },
    });
    if (!match) {
      throw new NotFoundError('Match not found.');
    }

    const rows = await prisma.commentary.findMany({
      where: {
        matchId,
        ballSeq: { lte: match.lastSeq },
      },
      orderBy: { ballSeq: 'desc' },
      take: 120,
    });
    res.status(200).json({
      commentaries: rows.map((c) => ({
        ballSeq: Number(c.ballSeq),
        text: c.text,
        source: c.source,
        createdAt: c.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/matches/:id/summary', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const summary = await getLatestCompletedInningsSummary(matchId);
    res.status(200).json({ summary });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/matches/:id/cycles', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const cycles = await prisma.matchCycle.findMany({
      where: { matchId },
      orderBy: { cycleNo: 'desc' },
      take: 15,
    });
    res.status(200).json({
      cycles: cycles.map((c) => ({
        id: c.id,
        cycle: c.cycleNo,
        status: c.status,
        startedAt: c.startedAt.toISOString(),
        completedAt: c.completedAt ? c.completedAt.toISOString() : null,
        resultSummary: (c.resultSummary as { summary?: string } | null)?.summary ?? null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/matches/:id/player-stats', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const stats = await getMatchPlayerStats(matchId);
    res.status(200).json(stats);
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/matches/:id/scorecard', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const scorecard = await getMatchScorecard(matchId);
    res.status(200).json(scorecard);
  } catch (err) {
    next(err);
  }
});

matchesRouter.post(
  '/matches/:id/simulate',
  authenticate,
  authorizeRole('admin'),
  async (req, res, next) => {
    try {
      const matchId = String(req.params.id);
      const result = await matchSimulator.ensureRunning(matchId);
      await prisma.adminAuditEvent.create({
        data: {
          actorUserId: req.user!.id,
          action: 'simulate_start',
          matchId,
          result: result.status,
        },
      });
      res.status(202).json(result);
    } catch (err) {
      next(err);
    }
  }
);

matchesRouter.get(
  '/admin/simulator',
  authenticate,
  authorizeRole('admin'),
  (req, res) => {
    const matchId = req.query.matchId ? String(req.query.matchId) : 'demo';
    res.status(200).json({
      simulator: matchSimulator.getStatus(matchId),
    });
  }
);
