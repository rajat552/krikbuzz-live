import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { prisma } from './db/client.js';
import { errorHandler } from './middleware/error-handler.js';
import { askRouter } from './modules/ask-match/ask.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { chatRouter } from './modules/chat/chat.routes.js';
import { matchesRouter } from './modules/matches/matches.routes.js';
import { predictionsRouter } from './modules/predictions/predictions.routes.js';
import { realtimeHub } from './modules/realtime/hub.js';
import { requestIdMiddleware } from './observability/request-id.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(requestIdMiddleware);

  const allowedOrigins = new Set(
    [
      ...env.APP_ORIGIN.split(',').map((s) => s.trim()),
      ...env.FRONTEND_ORIGIN.split(',').map((s) => s.trim()),
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      ...(env.NODE_ENV !== 'production'
        ? ['http://localhost:3100', 'http://127.0.0.1:3100']
        : []),
    ].filter(Boolean)
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: false,
      allowedHeaders: ['Content-Type', 'Authorization', 'x-request-id'],
    })
  );

  app.use(express.json({ limit: '64kb' }));

  // Exact required health contract: { "status": "ok" }
  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // Readiness check (DB connectivity + WS stats)
  app.get('/api/ready', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({
        status: 'ready',
        db: 'ok',
        ws: realtimeHub.getStats(),
      });
    } catch {
      res.status(503).json({
        status: 'unavailable',
        db: 'error',
      });
    }
  });

  app.use('/api', authRouter);
  app.use('/api', matchesRouter);
  app.use('/api', predictionsRouter);
  app.use('/api', chatRouter);
  app.use('/api', askRouter);

  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found.',
      },
    });
  });

  app.use(errorHandler);
  return app;
}
