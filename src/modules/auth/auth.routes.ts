import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { login } from './auth.controller.js';
import { loginSchema } from './auth.schema.js';
import { validateBody } from '../../middlewares/validate.js';
import { AppError } from '../../errors/app-error.js';

export const authRoutes = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, _res, next) =>
    next(
      new AppError(
        429,
        'RATE_LIMIT_EXCEEDED',
        'Muitas tentativas de login. Tente novamente mais tarde.',
      ),
    ),
});

authRoutes.post('/login', loginLimiter, validateBody(loginSchema), login);
