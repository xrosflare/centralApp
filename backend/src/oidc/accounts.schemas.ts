import { z } from 'zod';

/** Quantas contas um app confere de cada vez. */
export const MAX_ACCOUNTS = 1000;

/** `POST /oidc/accounts/missing`: os `sub` que o app guarda. */
export const missingAccountsSchema = z.object({
  subs: z
    .array(
      // Em minúsculas, como no banco: senão uma conta que existe pareceria excluída.
      z.uuid({ error: 'Cada sub deve ser um UUID' }).toLowerCase(),
    )
    .min(1, 'Informe ao menos um sub')
    .max(MAX_ACCOUNTS, `Informe no máximo ${MAX_ACCOUNTS} por vez`),
});
export type MissingAccountsDto = z.output<typeof missingAccountsSchema>;
