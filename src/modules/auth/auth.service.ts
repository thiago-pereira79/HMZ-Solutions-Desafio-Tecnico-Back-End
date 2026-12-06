import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { AppError } from '../../errors/app-error.js';
import { prisma } from '../../database/client.js';
import { hashPassword, verifyPassword } from '../../utils/password.js';
import type { LoginInput } from './auth.schema.js';

let invalidPasswordHash: Promise<string> | undefined;

function getInvalidPasswordHash(): Promise<string> {
  invalidPasswordHash ??= hashPassword('hmz-invalid-login-timing-placeholder');
  return invalidPasswordHash;
}

export class AuthService {
  async login(input: LoginInput): Promise<{ token: string }> {
    const user = await prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true, email: true, passwordHash: true, role: true },
    });

    const hash = user?.passwordHash ?? (await getInvalidPasswordHash());
    const passwordMatches = await verifyPassword(input.password, hash);
    if (!user || !passwordMatches || user.role !== 'ADMIN') {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha inválidos.');
    }

    const token = jwt.sign({}, env.JWT_SECRET, {
      algorithm: 'HS256',
      subject: String(user.id),
      issuer: 'hmz-solutions-api',
      audience: 'hmz-admin',
      expiresIn: Number(env.JWT_EXPIRES_IN.slice(0, -1)) * 60,
    });
    return { token };
  }
}
