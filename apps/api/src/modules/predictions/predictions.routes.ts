import { Router } from 'express';
import { PredictionRequestSchema } from '@krikbuzz/contracts';
import { authenticate } from '../../middleware/authenticate.js';
import { authorizeRole } from '../../middleware/authorize-role.js';
import { validateBody } from '../../middleware/validate-request.js';
import {
  getLeaderboard,
  getMatchPredictionState,
  getOverallLeaderboard,
  submitPrediction,
} from './predictions.service.js';

export const predictionsRouter = Router();

predictionsRouter.post(
  '/matches/:id/predictions',
  authenticate,
  authorizeRole('fan', 'admin'),
  validateBody(PredictionRequestSchema),
  async (req, res, next) => {
    try {
      const matchId = String(req.params.id);
      const prediction = await submitPrediction(matchId, req.user!.id, req.body);
      res.status(201).json({ prediction });
    } catch (err) {
      next(err);
    }
  }
);

predictionsRouter.get('/matches/:id/leaderboard', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const data = await getLeaderboard(matchId);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
});

predictionsRouter.get('/matches/:id/leaderboard/overall', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const data = await getOverallLeaderboard(matchId);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
});

predictionsRouter.get('/matches/:id/predictions/state', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const data = await getMatchPredictionState(matchId);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
});

predictionsRouter.get('/matches/:id/predictions/mine', authenticate, async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const data = await getMatchPredictionState(matchId, req.user!.id);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
});
