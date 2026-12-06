import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().url().startsWith('postgresql://'),
  JWT_SECRET: z
    .string()
    .min(43)
    .refine((value) => new Set(value).size >= 20),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^(5|10|15|30|60)m$/)
    .default('15m'),
  CORS_ORIGINS: z.string().default(''),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DEMO_SEED_ENABLED: z.enum(['true', 'false']).default('false'),
  DEMO_ADMIN_EMAIL: z.string().trim().toLowerCase().pipe(z.email()).default('admin@example.test'),
  DEMO_ADMIN_PASSWORD: z.string().min(12).optional(),
  DEMO_USER_PASSWORD: z.string().min(12).optional(),
});

const parsed = envSchema
  .superRefine((values, context) => {
    if (values.NODE_ENV === 'production' && values.JWT_SECRET.startsWith('local-only-')) {
      context.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'segredo demonstrativo proibido em produção',
      });
    }
  })
  .safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues.map((issue) => issue.path.join('.') + ': ' + issue.message);
  throw new Error('Configuração inválida: ' + issues.join('; '));
}

export const env = parsed.data;
export const corsOrigins = env.CORS_ORIGINS.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
