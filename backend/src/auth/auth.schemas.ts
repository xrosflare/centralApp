import { z } from 'zod';

/**
 * Login com nome de usuário ou e-mail (sem diferenciar maiúsculas).
 * No login não aplicamos regras de força de senha: só no cadastro/alteração.
 */
export const loginSchema = z.object({
  login: z.string().trim().toLowerCase().min(1).max(255),
  password: z.string().min(1).max(128),
});
export type LoginDto = z.infer<typeof loginSchema>;
