import { z } from 'zod';

const normalizedEmail = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const userIdSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d{0,9}$/)
    .transform(Number)
    .refine((id) => Number.isSafeInteger(id) && id <= 2_147_483_647),
});

export const listUsersQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(1_000_000).default(1),
    per_page: z.coerce.number().int().min(1).max(100).default(5),
  })
  .strict();

export const updateUserSchema = z
  .object({
    first_name: z.string().trim().min(1).max(100).optional(),
    last_name: z.string().trim().min(1).max(100).optional(),
    email: normalizedEmail.optional(),
    avatar: z.union([z.url().max(2048), z.null()]).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Informe ao menos um campo para atualização.');

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UserIdParams = z.infer<typeof userIdSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
