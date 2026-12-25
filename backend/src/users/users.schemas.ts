import { z } from 'zod';
import { USER_ROLES } from './user.entity.js';

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(255)
  .pipe(z.email());

/** Regras de senha aplicadas no cadastro/alteração (não no login). */
export const passwordSchema = z
  .string()
  .min(8, 'A senha deve ter pelo menos 8 caracteres')
  .max(128)
  .regex(/[a-zA-Z]/, 'A senha deve conter pelo menos uma letra')
  .regex(/\d/, 'A senha deve conter pelo menos um número');

export const systemIdsSchema = z.array(z.uuid()).max(500);

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(USER_ROLES).optional(),
  isActive: z.boolean().optional(),
  systemIds: systemIdsSchema.optional(),
});
export type CreateUserDto = z.infer<typeof createUserSchema>;

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: emailSchema,
    password: passwordSchema,
    role: z.enum(USER_ROLES),
    isActive: z.boolean(),
  })
  .partial();
export type UpdateUserDto = z.infer<typeof updateUserSchema>;

export const setUserSystemsSchema = z.object({ systemIds: systemIdsSchema });
export type SetUserSystemsDto = z.infer<typeof setUserSystemsSchema>;
