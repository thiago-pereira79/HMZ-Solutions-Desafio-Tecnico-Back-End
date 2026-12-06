import pino from 'pino';
import { env } from '../config/env.js';

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      'password',
      'token',
      'authorization',
      'headers.authorization',
      'DATABASE_URL',
      'JWT_SECRET',
    ],
    censor: '[REDACTED]',
  },
  base: { service: 'hmz-solutions-api', environment: env.NODE_ENV },
  timestamp: pino.stdTimeFunctions.isoTime,
});
