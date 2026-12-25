import { z } from 'zod';

/** Apenas http/https: impede `javascript:` e outros esquemas perigosos em links. */
const httpUrl = z
  .url({
    protocol: /^https?$/,
    error: 'Informe uma URL http:// ou https:// válida',
  })
  .max(2048);

export const createSystemSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'O nome do sistema deve ter pelo menos 2 caracteres')
    .max(120, 'O nome do sistema deve ter no máximo 120 caracteres'),
  description: z
    .string()
    .trim()
    .max(1000, 'A descrição deve ter no máximo 1000 caracteres')
    .nullable()
    .optional(),
  url: httpUrl,
  iconUrl: httpUrl.nullable().optional(),
  isActive: z.boolean().optional(),
});
export type CreateSystemDto = z.infer<typeof createSystemSchema>;

export const updateSystemSchema = createSystemSchema.partial();
export type UpdateSystemDto = z.infer<typeof updateSystemSchema>;
