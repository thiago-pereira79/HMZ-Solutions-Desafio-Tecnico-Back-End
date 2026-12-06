import { createServer } from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma } from './database/client.js';
import { Prisma } from './generated/prisma/client.js';
import { logger } from './utils/logger.js';

const server = createServer(createApp());

async function startServer() {
  try {
    await prisma.$connect();
    await prisma.$queryRaw(Prisma.raw('SELECT 1'));
  } catch {
    logger.fatal(
      { errorCode: 'DATABASE_CONNECTION_FAILED' },
      'Não foi possível conectar ao PostgreSQL',
    );
    process.exit(1);
  }

  server.on('error', (error: NodeJS.ErrnoException) => {
    const errorCode = error.code === 'EADDRINUSE' ? 'PORT_IN_USE' : 'HTTP_SERVER_START_FAILED';
    logger.fatal({ errorCode }, 'Não foi possível iniciar o servidor HTTP');
    void prisma.$disconnect().finally(() => process.exit(1));
  });

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, 'API iniciada');
  });
}

async function shutdown(signal: string) {
  logger.info({ signal }, 'Encerrando API');
  server.close(async (error) => {
    if (error) {
      logger.error({ errorCode: 'HTTP_SERVER_CLOSE_FAILED' }, 'Falha ao encerrar servidor HTTP');
      process.exitCode = 1;
    }
    try {
      await prisma.$disconnect();
      logger.info('Conexão com PostgreSQL encerrada');
    } catch {
      logger.error(
        { errorCode: 'DATABASE_DISCONNECT_FAILED' },
        'Falha ao encerrar conexão com PostgreSQL',
      );
      process.exitCode = 1;
    }
  });
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));

void startServer();
