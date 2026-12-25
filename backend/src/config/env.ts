import { z } from 'zod';

const csv = z.string().transform((value) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean),
);

/** Variável opcional: vazia (`ADMIN_EMAIL=`) conta como não definida. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (value === '' ? undefined : value),
    schema.optional(),
  );

/**
 * Variáveis de ambiente validadas na inicialização: a aplicação não sobe com
 * configuração faltando ou inválida.
 */
export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGINS: csv.default(['http://localhost:5173']),
  TRUST_PROXY: z.stringbool().default(false),

  DB_HOST: z.string().min(1).default('localhost'),
  DB_PORT: z.coerce.number().int().positive().default(5432),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  DB_NAME: z.string().min(1),
  DB_SSL: z.stringbool().default(false),

  JWT_SECRET: z
    .string()
    .min(
      32,
      'JWT_SECRET precisa ter pelo menos 32 caracteres (gere com: openssl rand -base64 48)',
    ),
  JWT_TTL: z
    .string()
    .regex(/^\d+(ms|s|m|h|d|w)$/, 'JWT_TTL deve ser como 15m, 8h ou 1d')
    .default('8h'),

  THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),

  ADMIN_NAME: z.string().min(1).default('Administrador'),
  ADMIN_EMAIL: optional(z.email()),
  ADMIN_PASSWORD: optional(z.string().min(8)),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(
      `Configuração inválida no .env:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
