import { Router } from 'express';
import { LoginRequestSchema, SignupRequestSchema } from '@krikbuzz/contracts';
import { validateBody } from '../../middleware/validate-request.js';
import { authenticate } from '../../middleware/authenticate.js';
import { loginUser, signupFan } from './auth.service.js';

export const authRouter = Router();

authRouter.post('/auth/signup', validateBody(SignupRequestSchema), async (req, res, next) => {
  try {
    const result = await signupFan(req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/auth/login', validateBody(LoginRequestSchema), async (req, res, next) => {
  try {
    const result = await loginUser(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', authenticate, (req, res) => {
  res.status(200).json({ user: req.user });
});
