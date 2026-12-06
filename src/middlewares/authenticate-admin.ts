import type { RequestHandler } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../database/client.js';
import { AppError } from '../errors/app-error.js';

export const authenticateAdmin: RequestHandler = async (req, res, next) => {
  const authorization = req.get('authorization');
  if (!authorization?.startsWith('Bearer ')) {
    next(new AppError(401, 'AUTHENTICATION_REQUIRED', 'Informe um token Bearer válido.'));
    return;
  }

  const token = authorization.slice('Bearer '.length).trim();
  if (!token || token.split('.').length !== 3) {
    next(new AppError(401, 'INVALID_TOKEN', 'Token inválido ou expirado.'));
    return;
  }

  let payload: JwtPayload;
  try {
    const verified = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'hmz-solutions-api',
      audience: 'hmz-admin',
      complete: false,
    });
    if (typeof verified === 'string') throw new Error('Invalid JWT payload');
    payload = verified;
  } catch {
    next(new AppError(401, 'INVALID_TOKEN', 'Token inválido ou expirado.'));
    return;
  }

  const subject = Number(payload.sub);
  if (!Number.isSafeInteger(subject) || subject < 1 || typeof payload.exp !== 'number') {
    next(new AppError(401, 'INVALID_TOKEN', 'Token inválido ou expirado.'));
    return;
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: subject },
      select: { id: true, role: true },
    });
    if (!user) {
      next(new AppError(401, 'INVALID_TOKEN', 'Token inválido ou expirado.'));
      return;
    }
    if (user.role !== 'ADMIN') {
      next(new AppError(403, 'ADMIN_REQUIRED', 'Esta operação exige perfil administrativo.'));
      return;
    }

    res.locals['authUserId'] = user.id;
    next();
  } catch (error) {
    next(error);
  }
};
