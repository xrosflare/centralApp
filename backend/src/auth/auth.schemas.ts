import { z } from 'zod';
import {
  emailSchema,
  passwordSchema,
  usernameSchema,
} from '../users/users.schemas.js';

/**
 * Login com nome de usuário ou e-mail (sem diferenciar maiúsculas).
 * No login não aplicamos regras de força de senha: só no cadastro/alteração.
 */
export const loginSchema = z.object({
  login: z.string().trim().toLowerCase().min(1).max(255),
  password: z.string().min(1).max(128),
});
export type LoginDto = z.infer<typeof loginSchema>;

/**
 * Cadastro público. Só estes campos são aceitos: papel, ativação e sistemas
 * enviados no corpo são descartados (a conta nasce como usuário comum, ativa e
 * sem sistemas). Aqui valem as regras de força de senha.
 */
export const signupSchema = z.object({
  name: z.string().trim().min(2, 'Informe seu nome').max(120),
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
});
export type SignupDto = z.infer<typeof signupSchema>;
