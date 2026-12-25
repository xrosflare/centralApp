import { z } from 'zod';

/** Validação de `:id` nas rotas (UUID). */
export const idParam = z.uuid({ error: 'ID inválido' });
