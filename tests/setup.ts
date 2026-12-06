process.env['NODE_ENV'] ??= 'test';
process.env['JWT_SECRET'] ??= '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-TEST';
process.env['JWT_EXPIRES_IN'] ??= '15m';
process.env['LOG_LEVEL'] ??= 'silent';
process.env['CORS_ORIGINS'] ??= 'http://localhost:5173';
process.env['DEMO_SEED_ENABLED'] ??= 'true';
process.env['DEMO_ADMIN_EMAIL'] ??= 'admin@example.test';
process.env['DEMO_ADMIN_PASSWORD'] ??= 'Admin-HMZ-Demo-2026!';
process.env['DEMO_USER_PASSWORD'] ??= 'User-HMZ-Demo-2026!';

const testDatabaseUrl = process.env['TEST_DATABASE_URL'];
if (testDatabaseUrl) {
  const parsed = new URL(testDatabaseUrl);
  const databaseName = parsed.pathname.replace(/^\//, '');
  if (
    !['localhost', '127.0.0.1', '::1'].includes(parsed.hostname) ||
    !databaseName.endsWith('_test')
  ) {
    throw new Error(
      'TEST_DATABASE_URL deve apontar para PostgreSQL local e banco com nome terminado em _test.',
    );
  }
  process.env['DATABASE_URL'] = testDatabaseUrl;
} else {
  process.env['DATABASE_URL'] ??=
    'postgresql://hmz:hmz_test_only@127.0.0.1:5432/hmz_solutions_test?schema=public';
}
