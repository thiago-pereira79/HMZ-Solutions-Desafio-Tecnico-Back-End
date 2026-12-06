import type { Request, Response } from 'express';
import { pinoHttp } from 'pino-http';
import { logger } from '../utils/logger.js';

export const requestLogger = pinoHttp<Request, Response>({
  logger,
  genReqId: () => crypto.randomUUID(),
  customProps: (req) => ({ requestId: req.id }),
  serializers: {
    req: (req) => ({
      id: req.id,
      method: req.method,
      route: (req as typeof req & { route?: { path?: string } }).route?.path ?? req.path,
    }),
    res: (res) => ({ statusCode: res.statusCode }),
  },
  customLogLevel: (_req, res, err) => {
    if (err || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
  customSuccessMessage: (req, res) =>
    req.method +
    ' ' +
    ((req as typeof req & { route?: { path?: string } }).route?.path ?? req.path) +
    ' ' +
    res.statusCode,
  customErrorMessage: (req, res) =>
    req.method +
    ' ' +
    ((req as typeof req & { route?: { path?: string } }).route?.path ?? req.path) +
    ' ' +
    res.statusCode,
  quietReqLogger: true,
});
