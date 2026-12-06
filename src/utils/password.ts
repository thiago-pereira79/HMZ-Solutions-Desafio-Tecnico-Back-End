import { randomBytes } from 'node:crypto';
import { argon2id, argon2Verify } from 'hash-wasm';

const passwordHashOptions = {
  iterations: 2,
  parallelism: 1,
  memorySize: 19_456,
  hashLength: 32,
  outputType: 'encoded' as const,
};

export async function hashPassword(password: string): Promise<string> {
  const encodedHash = await argon2id({
    password,
    salt: randomBytes(16),
    ...passwordHashOptions,
  });
  if (typeof encodedHash !== 'string') {
    throw new Error('A biblioteca Argon2id não retornou hash codificado.');
  }
  return encodedHash;
}

export async function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
  try {
    return await argon2Verify({ password, hash: encodedHash });
  } catch {
    return false;
  }
}
