import { z } from 'zod';
import { isSecureUrl } from '../config/env.js';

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

/**
 * Endereço de uma aplicação integrada. Por ele passam o code do login e o aviso
 * de saída: `http` só na própria máquina, e sem `#`, que o protocolo proíbe.
 */
const appUrl = httpUrl
  .refine(isSecureUrl, 'Use https:// (http:// só é aceito em localhost)')
  .refine((value) => !value.includes('#'), 'O endereço não pode ter #');

const appUrls = z
  .array(appUrl)
  .max(10, 'Informe no máximo 10 endereços')
  .transform((urls) => [...new Set(urls)]);

export const integrationSchema = z.object({
  redirectUris: appUrls.refine(
    (urls) => urls.length > 0,
    'Informe pelo menos um endereço de retorno do login',
  ),
  postLogoutRedirectUris: appUrls,
  backchannelLogoutUri: appUrl,
});
export type IntegrationDto = z.infer<typeof integrationSchema>;
