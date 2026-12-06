import 'dotenv/config';
import { Prisma, PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '../src/config/env.js';
import { hashPassword } from '../src/utils/password.js';

if (env.NODE_ENV === 'production' || env.DEMO_SEED_ENABLED !== 'true') {
  throw new Error('Seed demonstrativo bloqueado. Ative DEMO_SEED_ENABLED fora de produção.');
}
if (!env.DEMO_ADMIN_PASSWORD || !env.DEMO_USER_PASSWORD) {
  throw new Error('Configure DEMO_ADMIN_PASSWORD e DEMO_USER_PASSWORD antes do seed.');
}

const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });
async function main() {
  const adminHash = await hashPassword(env.DEMO_ADMIN_PASSWORD!);
  const userHash = await hashPassword(env.DEMO_USER_PASSWORD!);
  const reservedIds = Array.from({ length: 13 }, (_, index) => index + 1);

  await prisma.$transaction(
    async (transaction) => {
      const reservedUsers = await transaction.user.findMany({
        where: { id: { in: reservedIds } },
        select: { id: true, isDemoSeeded: true },
      });
      const collision = reservedUsers.find((user) => !user.isDemoSeeded);
      if (collision) {
        throw new Error(
          'Seed bloqueado: o ID reservado ' + collision.id + ' não pertence ao seed demonstrativo.',
        );
      }

      await transaction.user.upsert({
        where: { id: 1 },
        update: {
          firstName: 'Admin',
          lastName: 'Demonstrativo',
          email: env.DEMO_ADMIN_EMAIL,
          passwordHash: adminHash,
          role: 'ADMIN',
          isProtected: true,
          isDemoSeeded: true,
        },
        create: {
          id: 1,
          firstName: 'Admin',
          lastName: 'Demonstrativo',
          email: env.DEMO_ADMIN_EMAIL,
          passwordHash: adminHash,
          role: 'ADMIN',
          isProtected: true,
          isDemoSeeded: true,
          updatedAt: new Date(),
        },
      });

      for (let index = 1; index <= 12; index += 1) {
        const id = index + 1;
        const number = String(index).padStart(2, '0');
        const userData = {
          firstName: 'Usuário ' + number,
          lastName: 'Demonstrativo',
          email: 'usuario' + number + '@example.test',
          passwordHash: userHash,
          role: 'USER' as const,
          isProtected: false,
          isDemoSeeded: true,
        };

        await transaction.user.upsert({
          where: { id },
          update: userData,
          create: {
            id,
            ...userData,
            updatedAt: new Date(),
          },
        });
      }
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  console.info('Seed concluído: 1 administrador e 12 usuários fictícios.');
}

main()
  .catch((error: unknown) => {
    console.error(
      'Falha no seed demonstrativo:',
      error instanceof Error ? error.message : 'erro desconhecido',
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
