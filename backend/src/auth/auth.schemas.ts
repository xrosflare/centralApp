import { z } from 'zod';
import { emailSchema } from '../users/users.schemas.js';

/** No login não aplicamos regras de força de senha: só no cadastro/alteração. */
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});
export type LoginDto = z.infer<typeof loginSchema>;
