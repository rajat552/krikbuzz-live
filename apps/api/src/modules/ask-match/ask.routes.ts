import { Router } from 'express';
import { AskRequestSchema } from '@krikbuzz/contracts';
import { authenticate } from '../../middleware/authenticate.js';
import { authorizeRole } from '../../middleware/authorize-role.js';
import { validateBody } from '../../middleware/validate-request.js';
import { askMatchQuestion } from './ask.service.js';

export const askRouter = Router();

askRouter.post(
  '/matches/:id/ask',
  authenticate,
  authorizeRole('fan', 'admin'),
  validateBody(AskRequestSchema),
  async (req, res, next) => {
    try {
      const matchId = String(req.params.id);
      const result = await askMatchQuestion(matchId, req.body.question);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
);
