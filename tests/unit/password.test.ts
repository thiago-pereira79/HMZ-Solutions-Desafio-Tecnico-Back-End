import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../../src/utils/password.js';

describe('hash de senha Argon2id', () => {
  it('gera hash PHC com sal aleatório e valida apenas a senha correspondente', async () => {
    const password = 'Senha demonstrativa forte 2026!';
    const firstHash = await hashPassword(password);
    const secondHash = await hashPassword(password);

    expect(firstHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(firstHash).not.toBe(secondHash);
    await expect(verifyPassword(password, firstHash)).resolves.toBe(true);
    await expect(verifyPassword('senha incorreta', firstHash)).resolves.toBe(false);
    await expect(verifyPassword(password, 'hash inválido')).resolves.toBe(false);
  });
});
