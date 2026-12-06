import jwt from 'jsonwebtoken';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { env } from '../../src/config/env.js';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/database/client.js';

const app = createApp();
const enabled = Boolean(process.env['TEST_DATABASE_URL']);
let adminToken = '';
const adminEmail = process.env['DEMO_ADMIN_EMAIL'] ?? 'admin@example.test';
const adminPassword = process.env['DEMO_ADMIN_PASSWORD'] ?? 'Admin-HMZ-Demo-2026!';
const userPassword = process.env['DEMO_USER_PASSWORD'] ?? 'User-HMZ-Demo-2026!';

function tokenFor(subject: number, expiresIn: NonNullable<jwt.SignOptions['expiresIn']> = '15m') {
  return jwt.sign({}, env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: String(subject),
    issuer: 'hmz-solutions-api',
    audience: 'hmz-admin',
    expiresIn,
  });
}

describe.skipIf(!enabled)('API com PostgreSQL isolado', () => {
  beforeAll(async () => {
    await prisma.$connect();
    const admin = await prisma.user.findUnique({ where: { email: adminEmail } });
    if (!admin) throw new Error('Execute as migrations e o seed no banco TEST_DATABASE_URL.');
    const response = await request(app).post('/api/login').send({
      email: adminEmail,
      password: adminPassword,
    });
    expect(response.status).toBe(200);
    adminToken = response.body.token as string;
  });

  it('autentica somente administrador com resposta segura', async () => {
    const valid = await request(app)
      .post('/api/login')
      .send({ email: ' ADMIN@EXAMPLE.TEST ', password: adminPassword });
    expect(valid.status).toBe(200);
    expect(typeof valid.body.token).toBe('string');
    expect(Object.keys(valid.body)).toEqual(['token']);

    const wrongPassword = await request(app)
      .post('/api/login')
      .send({ email: adminEmail, password: 'senha incorreta' });
    expect(wrongPassword.status).toBe(401);

    const nonexistent = await request(app)
      .post('/api/login')
      .send({ email: 'missing@example.test', password: 'senha incorreta' });
    expect(nonexistent.status).toBe(401);
    expect(nonexistent.body.error.code).toBe('INVALID_CREDENTIALS');

    const nonAdmin = await request(app)
      .post('/api/login')
      .send({ email: 'usuario01@example.test', password: userPassword });
    expect(nonAdmin.status).toBe(401);

    const invalidEmail = await request(app)
      .post('/api/login')
      .send({ email: 'inválido', password: 'abc' });
    expect(invalidEmail.status).toBe(400);
    const missingFields = await request(app).post('/api/login').send({ email: adminEmail });
    expect(missingFields.status).toBe(400);
  });

  it('rejeita autenticação ausente, JWT inválido/expirado e perfil insuficiente', async () => {
    expect((await request(app).get('/api/users')).status).toBe(401);
    expect(
      (await request(app).get('/api/users').set('Authorization', 'Bearer inválido')).status,
    ).toBe(401);
    expect(
      (
        await request(app)
          .get('/api/users')
          .set('Authorization', 'Bearer ' + tokenFor(1, -1))
      ).status,
    ).toBe(401);
    expect(
      (
        await request(app)
          .get('/api/users')
          .set('Authorization', 'Bearer ' + tokenFor(2))
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .get('/api/users')
          .set('Authorization', 'Bearer ' + adminToken)
      ).status,
    ).toBe(200);
  });

  it('impede que outro administrador exclua a conta principal', async () => {
    const { hashPassword } = await import('../../src/utils/password.js');
    const secondaryPassword = 'Admin secundario de teste!';
    const secondary = await prisma.user.create({
      data: {
        id: 50,
        firstName: 'Admin',
        lastName: 'Secundário de teste',
        email: 'admin.secundario@example.test',
        passwordHash: await hashPassword(secondaryPassword),
        role: 'ADMIN',
        isProtected: false,
        isDemoSeeded: false,
        updatedAt: new Date(),
      },
    });

    try {
      const login = await request(app)
        .post('/api/login')
        .send({ email: secondary.email, password: secondaryPassword });
      expect(login.status).toBe(200);

      const response = await request(app)
        .delete('/api/users/1')
        .set('Authorization', 'Bearer ' + (login.body.token as string));
      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('PROTECTED_USER');
    } finally {
      await prisma.user.deleteMany({ where: { id: 50 } });
    }
  });

  it('pagina com tamanhos variados, ordem estável e sem dados confidenciais', async () => {
    const first = await request(app)
      .get('/api/users?page=1&per_page=5')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ page: 1, per_page: 5, total: 13, total_pages: 3 });
    expect(first.body.data).toHaveLength(5);
    expect(first.body.data.map((user: { id: number }) => user.id)).toEqual([1, 2, 3, 4, 5]);
    expect(JSON.stringify(first.body)).not.toMatch(/password|hash|token|role/i);

    const second = await request(app)
      .get('/api/users?page=2&per_page=5')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(second.body.data[0].id).toBe(6);

    const ten = await request(app)
      .get('/api/users?page=1&per_page=10')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(ten.body.data).toHaveLength(10);
    expect(ten.body.total_pages).toBe(2);

    const twentyFive = await request(app)
      .get('/api/users?page=1&per_page=25')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(twentyFive.body.data).toHaveLength(13);
    expect(twentyFive.body.total_pages).toBe(1);

    const emptyPage = await request(app)
      .get('/api/users?page=100&per_page=25')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(emptyPage.body.data).toEqual([]);
    expect(emptyPage.body.total).toBe(13);
  });

  it('rejeita parâmetros de paginação e JSON inválidos', async () => {
    const invalidPage = await request(app)
      .get('/api/users?page=0&per_page=101')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(invalidPage.status).toBe(400);
    expect(invalidPage.body.error.code).toBe('INVALID_QUERY');

    const malformed = await request(app)
      .post('/api/login')
      .set('Content-Type', 'application/json')
      .send('{');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('INVALID_JSON');
    expect(JSON.stringify(malformed.body)).not.toMatch(/stack|node_modules|sql/i);

    const oversized = await request(app)
      .post('/api/login')
      .set('Content-Type', 'application/json')
      .send('{' + ' '.repeat(17_000) + '}');
    expect(oversized.status).toBe(413);

    const unknownRoute = await request(app)
      .get('/api/unknown')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(unknownRoute.status).toBe(404);
  });

  it('consulta usuário e diferencia IDs inválidos e inexistentes', async () => {
    const found = await request(app)
      .get('/api/users/2')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(found.status).toBe(200);
    expect(found.body.data).toMatchObject({
      id: 2,
      email: 'usuario01@example.test',
      first_name: 'Usuário 01',
      last_name: 'Demonstrativo',
      avatar: null,
    });

    const invalid = await request(app)
      .get('/api/users/abc')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(invalid.status).toBe(400);

    const missing = await request(app)
      .get('/api/users/999')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(missing.status).toBe(404);
  });

  it('atualiza parcialmente no PostgreSQL e bloqueia duplicidade/mass assignment', async () => {
    const before = await prisma.user.findUniqueOrThrow({ where: { id: 2 } });
    await new Promise((resolve) => setTimeout(resolve, 5));
    const update = await request(app)
      .put('/api/users/2')
      .set('Authorization', 'Bearer ' + adminToken)
      .send({ first_name: 'Nome atualizado' });
    expect(update.status).toBe(200);
    expect(update.body.data.first_name).toBe('Nome atualizado');
    const persisted = await prisma.user.findUniqueOrThrow({ where: { id: 2 } });
    expect(persisted.firstName).toBe('Nome atualizado');
    expect(persisted.updatedAt.getTime()).toBeGreaterThan(before.updatedAt.getTime());

    const reloaded = await request(createApp())
      .get('/api/users/2')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(reloaded.body.data.first_name).toBe('Nome atualizado');

    const invalidFields = await request(app)
      .put('/api/users/2')
      .set('Authorization', 'Bearer ' + adminToken)
      .send({ first_name: ' ' });
    expect(invalidFields.status).toBe(400);

    const emptyUpdate = await request(app)
      .put('/api/users/2')
      .set('Authorization', 'Bearer ' + adminToken)
      .send({});
    expect(emptyUpdate.status).toBe(400);

    const forbiddenElevation = await request(app)
      .put('/api/users/2')
      .set('Authorization', 'Bearer ' + adminToken)
      .send({ role: 'ADMIN' });
    expect(forbiddenElevation.status).toBe(400);

    const duplicateEmail = await request(app)
      .put('/api/users/2')
      .set('Authorization', 'Bearer ' + adminToken)
      .send({ email: 'usuario02@example.test' });
    expect(duplicateEmail.status).toBe(409);

    const missing = await request(app)
      .put('/api/users/999')
      .set('Authorization', 'Bearer ' + adminToken)
      .send({ first_name: 'Nome' });
    expect(missing.status).toBe(404);
  });

  it('preserva o administrador principal e impede autoexclusão', async () => {
    const selfDelete = await request(app)
      .delete('/api/users/1')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(selfDelete.status).toBe(403);
    expect(selfDelete.body.error.code).toBe('SELF_DELETE_FORBIDDEN');
    const admin = await prisma.user.findUnique({ where: { id: 1 } });
    expect(admin?.isProtected).toBe(true);
    expect(admin?.isDemoSeeded).toBe(true);
    const { verifyPassword } = await import('../../src/utils/password.js');
    expect(await verifyPassword(adminPassword, admin!.passwordHash)).toBe(true);
  });

  it('exclui fisicamente, retorna 204 e recalcula listagem', async () => {
    const deleted = await request(app)
      .delete('/api/users/2')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(deleted.status).toBe(204);
    expect(deleted.text).toBe('');
    expect(await prisma.user.findUnique({ where: { id: 2 } })).toBeNull();

    const lookup = await request(app)
      .get('/api/users/2')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(lookup.status).toBe(404);

    const listing = await request(app)
      .get('/api/users?page=1&per_page=25')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(listing.body.total).toBe(12);
    expect(listing.body.data.some((user: { id: number }) => user.id === 2)).toBe(false);

    const missingDelete = await request(app)
      .delete('/api/users/999')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(missingDelete.status).toBe(404);
  });

  it('aplica limite de tentativas de login', async () => {
    let finalStatus = 0;
    for (let attempt = 0; attempt < 11; attempt += 1) {
      const response = await request(app)
        .post('/api/login')
        .send({ email: 'missing@example.test', password: 'senha errada' });
      finalStatus = response.status;
    }
    expect(finalStatus).toBe(429);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });
});
