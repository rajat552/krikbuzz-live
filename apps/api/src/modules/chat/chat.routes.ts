import { Router } from 'express';
import { ChatRequestSchema } from '@krikbuzz/contracts';
import { authenticate } from '../../middleware/authenticate.js';
import { authorizeRole } from '../../middleware/authorize-role.js';
import { validateBody } from '../../middleware/validate-request.js';
import { getRecentChatMessages, postChatMessage } from './chat.service.js';

export const chatRouter = Router();

chatRouter.get('/matches/:id/chat', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const messages = await getRecentChatMessages(matchId);
    res.status(200).json({ messages });
  } catch (err) {
    next(err);
  }
});

chatRouter.post(
  '/matches/:id/chat',
  authenticate,
  authorizeRole('fan', 'admin'),
  validateBody(ChatRequestSchema),
  async (req, res, next) => {
    try {
      const matchId = String(req.params.id);
      const message = await postChatMessage(matchId, req.user!, req.body.text);
      res.status(201).json({ message });
    } catch (err) {
      next(err);
    }
  }
);
