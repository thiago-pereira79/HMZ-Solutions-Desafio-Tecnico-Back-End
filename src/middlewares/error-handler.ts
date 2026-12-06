import type { ErrorRequestHandler, Request } from 'express';
import { Prisma } from '../generated/prisma/client.js';
import { AppError } from '../errors/app-error.js';
import { logger } from '../utils/logger.js';

type RequestWithLogger = Request & { log?: typeof logger };

export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, _next) => {
  void _next;
  let appError: AppError;

  if (error instanceof AppError) {
    appError = error;
  } else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    appError = new AppError(409, 'EMAIL_ALREADY_EXISTS', 'Já existe um usuário com este e-mail.');
  } else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
    appError = new AppError(404, 'USER_NOT_FOUND', 'Usuário não encontrado.');
  } else if (isBodyParserError(error, 'entity.parse.failed')) {
    appError = new AppError(400, 'INVALID_JSON', 'O corpo da requisição contém JSON inválido.');
  } else if (isBodyParserError(error, 'entity.too.large')) {
    appError = new AppError(
      413,
      'PAYLOAD_TOO_LARGE',
      'O corpo da requisição excede o limite permitido.',
    );
  } else {
    appError = new AppError(500, 'INTERNAL_ERROR', 'Ocorreu um erro interno.');
  }

  const requestLogger = (req as RequestWithLogger).log;
  requestLogger?.[appError.statusCode >= 500 ? 'error' : 'warn']({
    errorCode: appError.code,
    statusCode: appError.statusCode,
  });
  if (!requestLogger) logger.error({ errorCode: appError.code, statusCode: appError.statusCode });

  res.status(appError.statusCode).json({
    error: { code: appError.code, message: appError.message },
  });
};

function isBodyParserError(error: unknown, type: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    (error as { type?: unknown }).type === type
  );
}
