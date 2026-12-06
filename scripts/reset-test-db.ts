import { spawnSync } from 'node:child_process';

const url = process.env['TEST_DATABASE_URL'];
if (!url) {
  throw new Error('Defina TEST_DATABASE_URL para resetar um banco isolado de testes.');
}

const parsed = new URL(url);
const databaseName = parsed.pathname.replace(/^\//, '');
if (
  !['localhost', '127.0.0.1', '::1'].includes(parsed.hostname) ||
  !databaseName.endsWith('_test')
) {
  throw new Error('Reset bloqueado: use somente PostgreSQL local cujo banco termine em _test.');
}

const result = spawnSync('pnpm', ['exec', 'prisma', 'migrate', 'reset', '--force'], {
  stdio: 'inherit',
  env: { ...process.env, DATABASE_URL: url },
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
