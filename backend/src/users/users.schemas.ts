import { z } from 'zod';
import { USER_ROLES } from './user.entity.js';

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(255)
  .pipe(z.email());

/** Nome de usuário para login: sem "@", para nunca ser confundido com um e-mail. */
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'O nome de usuário deve ter pelo menos 3 caracteres')
  .max(50)
  .regex(
    /^[a-z0-9._-]+$/,
    'Use apenas letras, números, ponto, hífen ou sublinhado no nome de usuário',
  );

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
  username: usernameSchema.optional(),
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
    /** `null` remove o nome de usuário (o login passa a ser só pelo e-mail). */
    username: usernameSchema.nullable(),
    email: emailSchema,
    password: passwordSchema,
    role: z.enum(USER_ROLES),
    isActive: z.boolean(),
  })
  .partial();
export type UpdateUserDto = z.infer<typeof updateUserSchema>;

export const setUserSystemsSchema = z.object({ systemIds: systemIdsSchema });
export type SetUserSystemsDto = z.infer<typeof setUserSystemsSchema>;
