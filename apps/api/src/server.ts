import http from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma } from './db/client.js';
import { seedDatabase } from './db/seed.js';
import { commentaryWorker } from './modules/outbox/commentary-worker.js';
import { realtimeHub } from './modules/realtime/hub.js';
import { matchSimulator } from './modules/simulator/simulator.service.js';
import { logger } from './observability/logger.js';

async function initDatabaseAndWorkers(attempt = 1): Promise<void> {
  try {
    await prisma.$connect();
    logger.info('Connected to PostgreSQL');

    await seedDatabase();
    commentaryWorker.start();

    if (env.SIMULATOR_ENABLED) {
      await matchSimulator.ensureRunning('demo');
    }
  } catch (err) {
    const delayMs = Math.min(3000 * attempt, 15000);
    logger.error(
      { err, attempt, retryInMs: delayMs },
      'Database initialization failed; retrying'
    );
    setTimeout(() => {
      void initDatabaseAndWorkers(attempt + 1);
    }, delayMs);
  }
}

async function main(): Promise<void> {
  const app = createApp();
  const server = http.createServer(app);

  realtimeHub.attach(server);

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'Krikbuzz Live API listening');
    void initDatabaseAndWorkers();
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down gracefully');
    matchSimulator.stopAll();
    commentaryWorker.stop();
    realtimeHub.close();
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch(async (err) => {
  logger.fatal({ err }, 'Failed to start Krikbuzz Live API');
  await prisma.$disconnect();
  process.exit(1);
});
