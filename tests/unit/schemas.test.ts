import { describe, expect, it } from 'vitest';
import { loginSchema } from '../../src/modules/auth/auth.schema.js';
import {
  listUsersQuerySchema,
  updateUserSchema,
  userIdSchema,
} from '../../src/modules/users/users.schema.js';

describe('schemas HTTP', () => {
  it('normaliza e-mail de login', () => {
    expect(loginSchema.parse({ email: ' Admin@Example.Test ', password: 'secret' }).email).toBe(
      'admin@example.test',
    );
  });

  it('usa valores padrão da paginação e aceita tamanhos do protótipo', () => {
    expect(listUsersQuerySchema.parse({})).toEqual({ page: 1, per_page: 5 });
    expect(listUsersQuerySchema.parse({ page: '2', per_page: '10' })).toEqual({
      page: 2,
      per_page: 10,
    });
    expect(listUsersQuerySchema.parse({ per_page: '25' }).per_page).toBe(25);
  });

  it('rejeita paginação fora dos limites e parâmetros desconhecidos', () => {
    expect(listUsersQuerySchema.safeParse({ page: '0' }).success).toBe(false);
    expect(listUsersQuerySchema.safeParse({ per_page: '101' }).success).toBe(false);
    expect(listUsersQuerySchema.safeParse({ extra: 'value' }).success).toBe(false);
  });

  it('aceita IDs positivos e rejeita formatos inválidos', () => {
    expect(userIdSchema.parse({ id: '12' }).id).toBe(12);
    for (const id of ['0', '-1', '1.1', 'abc', '01', '2147483648']) {
      expect(userIdSchema.safeParse({ id }).success).toBe(false);
    }
  });

  it('aceita atualizações parciais e bloqueia mass assignment', () => {
    expect(updateUserSchema.parse({ first_name: '  Ana  ' })).toEqual({ first_name: 'Ana' });
    expect(updateUserSchema.parse({ avatar: null })).toEqual({ avatar: null });
    expect(updateUserSchema.safeParse({}).success).toBe(false);
    expect(updateUserSchema.safeParse({ role: 'ADMIN' }).success).toBe(false);
    expect(updateUserSchema.safeParse({ passwordHash: 'plain' }).success).toBe(false);
  });
});
