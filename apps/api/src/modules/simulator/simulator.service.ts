import {
  buildScoreProjection,
  validateDeliveryOutcome,
  type WicketType,
} from '@krikbuzz/cricket-domain';
import { Prisma } from '@prisma/client';
import { env } from '../../config/env.js';
import { prisma } from '../../db/client.js';
import { logger } from '../../observability/logger.js';
import { NotFoundError } from '../../shared/errors.js';
import { serializeBallFrame } from '../matches/ball-serializer.js';
import { buildInningsSummary } from '../matches/summary.service.js';
import { commentaryWorker } from '../outbox/commentary-worker.js';
import { broadcastLeaderboard, settlePredictionWindowInTx } from '../predictions/predictions.service.js';
import { realtimeHub } from '../realtime/hub.js';

interface GeneratedOutcome {
  batterRuns: number;
  wideRuns: number;
  noballRuns: number;
  byeRuns: number;
  legbyeRuns: number;
  isWicket: boolean;
  wicketType: WicketType | null;
}

function pickRandomDeliveryOutcome(): GeneratedOutcome {
  const r = Math.random();
  if (r < 0.28) {
    return { batterRuns: 0, wideRuns: 0, noballRuns: 0, byeRuns: 0, legbyeRuns: 0, isWicket: false, wicketType: null };
  }
  if (r < 0.58) {
    return { batterRuns: 1, wideRuns: 0, noballRuns: 0, byeRuns: 0, legbyeRuns: 0, isWicket: false, wicketType: null };
  }
  if (r < 0.70) {
    return { batterRuns: 2, wideRuns: 0, noballRuns: 0, byeRuns: 0, legbyeRuns: 0, isWicket: false, wicketType: null };
  }
  if (r < 0.82) {
    return { batterRuns: 4, wideRuns: 0, noballRuns: 0, byeRuns: 0, legbyeRuns: 0, isWicket: false, wicketType: null };
  }
  if (r < 0.89) {
    return { batterRuns: 6, wideRuns: 0, noballRuns: 0, byeRuns: 0, legbyeRuns: 0, isWicket: false, wicketType: null };
  }
  if (r < 0.93) {
    return { batterRuns: 0, wideRuns: 1, noballRuns: 0, byeRuns: 0, legbyeRuns: 0, isWicket: false, wicketType: null };
  }
  if (r < 0.95) {
    return { batterRuns: 1, wideRuns: 0, noballRuns: 1, byeRuns: 0, legbyeRuns: 0, isWicket: false, wicketType: null };
  }
  if (r < 0.97) {
    return { batterRuns: 0, wideRuns: 0, noballRuns: 0, byeRuns: 0, legbyeRuns: 1, isWicket: false, wicketType: null };
  }
  const wicketTypes: WicketType[] = ['bowled', 'caught', 'lbw', 'run_out'];
  const wicketType = wicketTypes[Math.floor(Math.random() * wicketTypes.length)];
  return { batterRuns: 0, wideRuns: 0, noballRuns: 0, byeRuns: 0, legbyeRuns: 0, isWicket: true, wicketType };
}

class MatchSimulator {
  private runningMatches = new Set<string>();
  private timers = new Map<string, NodeJS.Timeout>();
  private inFlight = new Set<string>();
  private lastTickAt = new Map<string, string>();
  private lastError = new Map<string, string>();

  public async ensureRunning(matchId: string): Promise<{ status: 'running' }> {
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { id: true },
    });
    if (!match) {
      throw new NotFoundError('Match not found.');
    }

    if (this.runningMatches.has(matchId)) {
      return { status: 'running' };
    }

    this.runningMatches.add(matchId);
    logger.info({ matchId, intervalMs: env.SIMULATOR_INTERVAL_MS }, 'Starting match simulator loop');
    this.scheduleNext(matchId, 200);
    return { status: 'running' };
  }

  public stopAll(): void {
    for (const [matchId, timer] of this.timers.entries()) {
      clearTimeout(timer);
      this.runningMatches.delete(matchId);
    }
    this.timers.clear();
  }

  public getStatus(matchId: string) {
    return {
      matchId,
      running: this.runningMatches.has(matchId),
      inFlight: this.inFlight.has(matchId),
      intervalMs: env.SIMULATOR_INTERVAL_MS,
      lastTickAt: this.lastTickAt.get(matchId) ?? null,
      lastError: this.lastError.get(matchId) ?? null,
    };
  }

  private scheduleNext(matchId: string, delayMs = env.SIMULATOR_INTERVAL_MS): void {
    if (!this.runningMatches.has(matchId)) return;
    const existing = this.timers.get(matchId);
    if (existing) clearTimeout(existing);

    const timer = setTimeout(() => {
      this.tick(matchId, { enforceCadence: true }).catch((err) => {
        logger.error({ err, matchId }, 'Simulator tick error');
        this.lastError.set(matchId, err instanceof Error ? err.message : 'Unknown error');
      }).finally(() => {
        if (this.runningMatches.has(matchId)) {
          this.scheduleNext(matchId, env.SIMULATOR_INTERVAL_MS);
        }
      });
    }, delayMs);

    this.timers.set(matchId, timer);
  }

  public async tick(
    matchId: string,
    options: { enforceCadence?: boolean } = {}
  ): Promise<boolean> {
    if (this.inFlight.has(matchId)) return false;
    this.inFlight.add(matchId);

    try {
      const outcome = validateDeliveryOutcome(pickRandomDeliveryOutcome());

      const result = await prisma.$transaction(async (tx) => {
        // Lock match row for atomic sequence allocation & multi-process singleton cadence guard
        const lockedMatches = await tx.$queryRaw<
          Array<{
            id: string;
            format_overs: number;
            current_cycle_no: number;
            current_innings_no: number;
            next_seq: bigint;
            updated_at: Date;
          }>
        >`SELECT id, format_overs, current_cycle_no, current_innings_no, next_seq, updated_at
          FROM matches
          WHERE id = ${matchId}
          FOR UPDATE`;

        const matchRow = lockedMatches[0];
        if (!matchRow) {
          throw new NotFoundError(`Match ${matchId} not found`);
        }

        if (options.enforceCadence) {
          const elapsedMs = Date.now() - new Date(matchRow.updated_at).getTime();
          if (elapsedMs < env.SIMULATOR_INTERVAL_MS * 0.75) {
            return null;
          }
        }

        const seq = matchRow.next_seq;
        const cycleNo = matchRow.current_cycle_no;
        const inningsNo = matchRow.current_innings_no;
        const maxOvers = matchRow.format_overs;

        const innings = await tx.innings.findUnique({
          where: {
            matchId_cycleNo_inningsNo: { matchId, cycleNo, inningsNo },
          },
          include: {
            battingTeam: { include: { players: { orderBy: { batOrder: 'asc' } } } },
            bowlingTeam: { include: { players: { orderBy: { batOrder: 'asc' } } } },
          },
        });

        if (!innings) {
          throw new Error(`Missing innings ${inningsNo} for cycle ${cycleNo}`);
        }

        const batPlayers = innings.battingTeam.players;
        const bowlPlayers = innings.bowlingTeam.players;

        const striker =
          batPlayers.find((p) => p.id === innings.strikerId) ?? batPlayers[0];
        const nonStriker =
          batPlayers.find((p) => p.id === innings.nonStrikerId) ?? batPlayers[1];
        const bowler =
          bowlPlayers.find((p) => p.id === innings.bowlerId) ?? bowlPlayers[bowlPlayers.length - 1];

        const currentOverNo = Math.min(Math.floor(innings.legalBalls / 6) + 1, maxOvers);

        // Count attempts already bowled in this over
        const prevAttempts = await tx.ball.count({
          where: { matchId, cycleNo, inningsNo, overNo: currentOverNo },
        });
        const deliveryAttemptNo = prevAttempts + 1;

        const newLegalBalls = innings.legalBalls + (outcome.isLegal ? 1 : 0);
        const legalBallNo = outcome.isLegal ? ((innings.legalBalls % 6) + 1) : null;
        const newRuns = innings.runs + outcome.totalRuns;
        const newExtras = innings.extras + outcome.extras;
        const newWickets = innings.wickets + (outcome.isWicket ? 1 : 0);

        // Lock prediction window for currentOverNo when its first delivery commits
        let lockedOver: number | null = null;
        const winRows = await tx.$queryRaw<
          Array<{ id: string; status: string }>
        >`SELECT id, status::text FROM prediction_windows
          WHERE match_id = ${matchId}
            AND cycle_no = ${cycleNo}
            AND innings_no = ${inningsNo}
            AND over_no = ${currentOverNo}
          FOR UPDATE`;

        if (winRows[0] && winRows[0].status === 'open') {
          await tx.predictionWindow.update({
            where: { id: winRows[0].id },
            data: { status: 'locked', lockedAt: new Date() },
          });
          lockedOver = currentOverNo;
        }

        // Insert ball
        const ball = await tx.ball.create({
          data: {
            matchId,
            seq,
            cycleNo,
            inningsNo,
            overNo: currentOverNo,
            deliveryAttemptNo,
            legalBallNo,
            strikerId: striker.id,
            strikerName: striker.name,
            nonStrikerId: nonStriker.id,
            nonStrikerName: nonStriker.name,
            bowlerId: bowler.id,
            bowlerName: bowler.name,
            batterRuns: outcome.batterRuns,
            wideRuns: outcome.wideRuns,
            noballRuns: outcome.noballRuns,
            byeRuns: outcome.byeRuns,
            legbyeRuns: outcome.legbyeRuns,
            penaltyRuns: 0,
            extras: outcome.extras,
            totalRuns: outcome.totalRuns,
            isLegal: outcome.isLegal,
            isWicket: outcome.isWicket,
            wicketType: outcome.wicketType,
            dismissedBatterId: outcome.isWicket ? striker.id : null,
            dismissedBatterName: outcome.isWicket ? striker.name : null,
            scoreRuns: newRuns,
            scoreWickets: newWickets,
            scoreLegalBalls: newLegalBalls,
            scoreTargetRuns: innings.targetRuns,
          },
        });

        // Outbox commentary job
        await tx.outboxEvent.create({
          data: {
            aggregateType: 'match',
            aggregateId: matchId,
            aggregateSeq: seq,
            eventType: 'ball.commentary',
            payload: {
              matchId,
              ballSeq: Number(seq),
              over: currentOverNo,
              legalBallNo,
              deliveryAttemptNo,
              striker: striker.name,
              nonStriker: nonStriker.name,
              bowler: bowler.name,
              batterRuns: outcome.batterRuns,
              wideRuns: outcome.wideRuns,
              noballRuns: outcome.noballRuns,
              byeRuns: outcome.byeRuns,
              legbyeRuns: outcome.legbyeRuns,
              totalRuns: outcome.totalRuns,
              isLegal: outcome.isLegal,
              isWicket: outcome.isWicket,
              wicketType: outcome.wicketType,
              dismissedBatter: outcome.isWicket ? striker.name : null,
              scoreRuns: newRuns,
              scoreWickets: newWickets,
              oversDisplay: buildScoreProjection(newRuns, newWickets, newLegalBalls).overs,
            } as unknown as Prisma.InputJsonValue,
          },
        });

        // Determine next striker / non-striker / bowler
        let nextStrikerId = striker.id;
        let nextNonStrikerId = nonStriker.id;
        let nextBatterOrd = innings.nextBatterOrd;

        if (outcome.isWicket && newWickets < 10) {
          const incoming = batPlayers[nextBatterOrd - 1] ?? batPlayers[batPlayers.length - 1];
          nextStrikerId = incoming.id;
          nextBatterOrd = Math.min(nextBatterOrd + 1, batPlayers.length + 1);
        }

        // Strike rotation on odd runs
        const runsForStrike = outcome.batterRuns + outcome.byeRuns + outcome.legbyeRuns;
        if (runsForStrike % 2 === 1) {
          const temp = nextStrikerId;
          nextStrikerId = nextNonStrikerId;
          nextNonStrikerId = temp;
        }

        const overCompleted = outcome.isLegal && newLegalBalls % 6 === 0;
        let nextBowlerId = bowler.id;
        if (overCompleted) {
          // Swap strike at over end
          const temp = nextStrikerId;
          nextStrikerId = nextNonStrikerId;
          nextNonStrikerId = temp;
          // Rotate bowler from bottom 5 players
          const bowlersPool = bowlPlayers.slice(-5);
          const curIdx = bowlersPool.findIndex((b) => b.id === bowler.id);
          nextBowlerId = bowlersPool[(curIdx + 1) % bowlersPool.length].id;
        }

        const targetReached =
          inningsNo === 2 && innings.targetRuns !== null && newRuns >= innings.targetRuns;
        const allOut = newWickets >= 10;
        const oversExhausted = newLegalBalls >= maxOvers * 6;
        const inningsCompleted = targetReached || allOut || oversExhausted;

        await tx.innings.update({
          where: { id: innings.id },
          data: {
            runs: newRuns,
            wickets: newWickets,
            legalBalls: newLegalBalls,
            extras: newExtras,
            lastSeq: seq,
            strikerId: nextStrikerId,
            nonStrikerId: nextNonStrikerId,
            bowlerId: nextBowlerId,
            nextBatterOrd,
            status: inningsCompleted ? 'completed' : 'live',
            completedAt: inningsCompleted ? new Date() : null,
          },
        });

        let settledLeaderboard = false;
        if (overCompleted || inningsCompleted) {
          const settled = await settlePredictionWindowInTx(
            tx,
            matchId,
            cycleNo,
            inningsNo,
            currentOverNo
          );
          if (settled) settledLeaderboard = true;
        }

        let nextStateEvent: {
          cycle: number;
          innings: number;
          status: string;
          score: ReturnType<typeof buildScoreProjection>;
        } | null = null;

        if (!inningsCompleted && overCompleted && currentOverNo < maxOvers) {
          // Ensure upcoming over+1 and over+2 windows exist
          const nextOverToOpen = currentOverNo + 2;
          if (nextOverToOpen <= maxOvers) {
            await tx.predictionWindow.upsert({
              where: {
                matchId_cycleNo_inningsNo_overNo: {
                  matchId,
                  cycleNo,
                  inningsNo,
                  overNo: nextOverToOpen,
                },
              },
              create: {
                matchId,
                cycleNo,
                inningsNo,
                overNo: nextOverToOpen,
                status: 'open',
              },
              update: {},
            });
          }
        }

        if (inningsCompleted) {
          // Cancel any remaining open prediction windows for this innings
          await tx.predictionWindow.updateMany({
            where: {
              matchId,
              cycleNo,
              inningsNo,
              status: 'open',
            },
            data: { status: 'cancelled', settledAt: new Date() },
          });

          if (inningsNo === 1) {
            // Transition to Innings 2
            const targetRuns = newRuns + 1;
            const newBatPlayers = bowlPlayers;
            const newBowlPlayers = batPlayers;

            await tx.innings.create({
              data: {
                matchId,
                cycleNo,
                inningsNo: 2,
                battingTeamId: innings.bowlingTeamId,
                bowlingTeamId: innings.battingTeamId,
                runs: 0,
                wickets: 0,
                legalBalls: 0,
                extras: 0,
                status: 'live',
                targetRuns,
                lastSeq: seq,
                strikerId: newBatPlayers[0].id,
                nonStrikerId: newBatPlayers[1].id,
                bowlerId: newBowlPlayers[newBowlPlayers.length - 1].id,
                nextBatterOrd: 3,
              },
            });

            await tx.predictionWindow.createMany({
              data: [
                { matchId, cycleNo, inningsNo: 2, overNo: 1, status: 'open' },
                { matchId, cycleNo, inningsNo: 2, overNo: 2, status: 'open' },
              ],
            });

            await tx.match.update({
              where: { id: matchId },
              data: {
                currentInningsNo: 2,
                nextSeq: seq + 1n,
                lastSeq: seq,
              },
            });

            nextStateEvent = {
              cycle: cycleNo,
              innings: 2,
              status: 'live',
              score: buildScoreProjection(0, 0, 0, targetRuns),
            };
          } else {
            // Innings 2 completed -> finish cycle and start next cycle!
            const resultText = targetReached
              ? `${innings.battingTeam.shortName} won by ${10 - newWickets} wickets`
              : `${innings.bowlingTeam.shortName} won by ${(innings.targetRuns ?? 1) - 1 - newRuns} runs`;

            await tx.matchCycle.update({
              where: { matchId_cycleNo: { matchId, cycleNo } },
              data: {
                status: 'completed',
                completedAt: new Date(),
                resultSummary: { summary: resultText },
              },
            });

            const nextCycleNo = cycleNo + 1;
            await tx.matchCycle.create({
              data: {
                matchId,
                cycleNo: nextCycleNo,
                status: 'live',
              },
            });

            // Swap back to original team 1 batting in innings 1 of new cycle
            await tx.innings.create({
              data: {
                matchId,
                cycleNo: nextCycleNo,
                inningsNo: 1,
                battingTeamId: innings.bowlingTeamId,
                bowlingTeamId: innings.battingTeamId,
                runs: 0,
                wickets: 0,
                legalBalls: 0,
                extras: 0,
                status: 'live',
                lastSeq: seq,
                strikerId: bowlPlayers[0].id,
                nonStrikerId: bowlPlayers[1].id,
                bowlerId: batPlayers[batPlayers.length - 1].id,
                nextBatterOrd: 3,
              },
            });

            await tx.predictionWindow.createMany({
              data: [
                { matchId, cycleNo: nextCycleNo, inningsNo: 1, overNo: 1, status: 'open' },
                { matchId, cycleNo: nextCycleNo, inningsNo: 1, overNo: 2, status: 'open' },
              ],
            });

            await tx.match.update({
              where: { id: matchId },
              data: {
                currentCycleNo: nextCycleNo,
                currentInningsNo: 1,
                nextSeq: seq + 1n,
                lastSeq: seq,
              },
            });

            nextStateEvent = {
              cycle: nextCycleNo,
              innings: 1,
              status: 'live',
              score: buildScoreProjection(0, 0, 0, null),
            };
          }
        } else {
          await tx.match.update({
            where: { id: matchId },
            data: {
              nextSeq: seq + 1n,
              lastSeq: seq,
            },
          });
        }

        return {
          ball,
          cycleNo,
          inningsNo,
          lockedOver,
          settledLeaderboard,
          nextStateEvent,
        };
      }, { timeout: 15000, maxWait: 10000 });

      if (!result) {
        return false;
      }

      this.lastTickAt.set(matchId, new Date().toISOString());
      this.lastError.delete(matchId);

      // Publish committed ball IMMEDIATELY after transaction commit
      const frame = {
        ...serializeBallFrame(result.ball),
        createdAt: new Date().toISOString(),
      };
      realtimeHub.publish(matchId, frame);

      if (result.lockedOver !== null) {
        realtimeHub.publish(matchId, {
          type: 'prediction_locked',
          matchId,
          cycle: result.cycleNo,
          innings: result.inningsNo,
          over: result.lockedOver,
        });
      }

      if (result.settledLeaderboard) {
        await broadcastLeaderboard(matchId, result.cycleNo, result.inningsNo);
      }

      if (result.nextStateEvent) {
        const summary = await buildInningsSummary(
          matchId,
          result.cycleNo,
          result.inningsNo
        );
        if (summary) {
          realtimeHub.publish(matchId, {
            type: 'innings_summary',
            matchId,
            cycle: summary.cycle,
            innings: summary.innings,
            battingTeam: summary.battingTeam,
            scoreText: summary.scoreText,
            highlights: summary.highlights,
            createdAt: summary.createdAt,
          });
        }
        realtimeHub.publish(matchId, {
          type: 'match_state',
          matchId,
          ...result.nextStateEvent,
        });
      }

      // Trigger async commentary worker without blocking
      commentaryWorker.triggerSoon();
      return true;
    } finally {
      this.inFlight.delete(matchId);
    }
  }
}

export const matchSimulator = new MatchSimulator();
