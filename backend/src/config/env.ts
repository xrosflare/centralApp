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
 * Segredo dos `.env.example`, para a aplicação rodar localmente sem configurar
 * nada. Recusado quando NODE_ENV=production.
 */
export const DEV_JWT_SECRET =
  'segredo-de-desenvolvimento-local-troque-em-producao';

/**
 * Variáveis de ambiente validadas na inicialização: a aplicação não sobe com
 * configuração faltando ou inválida.
 */
const baseEnvSchema = z.object({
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

  /** Cria as contas de desenvolvimento (admin/admin, testerA e testerB). */
  SEED_DEV_USERS: z.stringbool().default(false),

  /** Permite que qualquer pessoa crie uma conta de usuário comum na tela de login. */
  SIGNUP_ENABLED: z.stringbool().default(false),
});

/** Travas de produção: nada de contas de teste nem do segredo de exemplo. */
export const envSchema = baseEnvSchema.superRefine((env, ctx) => {
  if (env.NODE_ENV !== 'production') return;
  if (env.SEED_DEV_USERS) {
    ctx.addIssue({
      code: 'custom',
      path: ['SEED_DEV_USERS'],
      message:
        'SEED_DEV_USERS cria contas com senhas fracas e não é permitido com NODE_ENV=production',
    });
  }
  if (env.JWT_SECRET === DEV_JWT_SECRET) {
    ctx.addIssue({
      code: 'custom',
      path: ['JWT_SECRET'],
      message:
        'JWT_SECRET ainda é o valor de exemplo; gere um segredo novo para produção',
    });
  }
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
