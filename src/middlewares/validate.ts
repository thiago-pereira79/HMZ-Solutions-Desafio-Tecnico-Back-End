import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { AppError } from '../errors/app-error.js';

export function validateBody(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(
        new AppError(
          400,
          'VALIDATION_ERROR',
          result.error.issues.map((issue) => issue.message).join(' '),
        ),
      );
      return;
    }
    req.body = result.data;
    next();
  };
}

export function validateParams(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      next(new AppError(400, 'INVALID_ID', 'O identificador informado é inválido.'));
      return;
    }
    next();
  };
}

export function validateQuery(schema: ZodType): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      next(
        new AppError(
          400,
          'INVALID_QUERY',
          'Parâmetros de consulta inválidos. Confira page e per_page.',
        ),
      );
      return;
    }
    res.locals['validatedQuery'] = result.data;
    next();
  };
}
