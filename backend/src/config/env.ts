import { BlockList, isIPv4 } from 'node:net';
import type { ConfigService } from '@nestjs/config';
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

const DURATION_UNITS = {
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
  w: 604_800_000,
} as const;
type DurationUnit = keyof typeof DURATION_UNITS;
export type DurationText = `${number}${DurationUnit}`;

/** Duração como `30m`, `2h` ou `7d`, no formato que o @nestjs/authentication aceita. */
const duration = (name: string) =>
  z
    .string()
    .regex(/^[1-9]\d*[smhdw]$/, `${name} deve ser como 30m, 2h ou 7d`)
    .transform((value) => value as DurationText);

/** Milissegundos de uma duração já validada (`2h` → 7_200_000). */
export function durationToMs(value: DurationText): number {
  const unit = value.slice(-1) as DurationUnit;
  return Number(value.slice(0, -1)) * DURATION_UNITS[unit];
}

/** Endereços que são sempre a própria máquina: só neles se aceita `http`. */
export const LOOPBACK_HOSTS: ReadonlySet<string> = new Set([
  'localhost',
  '127.0.0.1',
  '[::1]',
]);

/** Redes domésticas (RFC 1918): a internet nunca leva a estes endereços. */
const PRIVATE_NETWORKS = new BlockList();
PRIVATE_NETWORKS.addSubnet('10.0.0.0', 8);
PRIVATE_NETWORKS.addSubnet('172.16.0.0', 12);
PRIVATE_NETWORKS.addSubnet('192.168.0.0', 16);

export const isPrivateHost = (hostname: string): boolean =>
  isIPv4(hostname) && PRIVATE_NETWORKS.check(hostname);

/** `https`, ou `http` só na própria máquina (desenvolvimento e uso local). */
export function isSecureUrl(value: string): boolean {
  const url = URL.parse(value);
  if (!url) return false;
  return (
    url.protocol === 'https:' ||
    (url.protocol === 'http:' && LOOPBACK_HOSTS.has(url.hostname))
  );
}

/** Usado sem `OIDC_SECRET` fora de produção. Público: não protege nada. */
const DEV_OIDC_SECRET = 'central-apenas-para-desenvolvimento-local';

/** O pacote grava o último uso da sessão no máximo uma vez por minuto. */
const SESSION_TOUCH_INTERVAL_MS = 60_000;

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

  /**
   * IP deste computador na rede local, para abrir a Central em outro aparelho, por https
   * (frontend/lan-https.sh). Vazia, só o próprio computador.
   */
  LAN_HOST: optional(
    z
      .string()
      .refine(
        isPrivateHost,
        'LAN_HOST deve ser o IP deste computador na rede local, sem porta (ex.: 192.168.0.10)',
      ),
  ),
  /** Porta do https na rede local. */
  HTTPS_PORT: z.coerce.number().int().positive().default(8443),
  /** Certificado raiz dos apps desta máquina, para avisar a saída a eles pelo IP. */
  LAN_CA_FILE: optional(z.string().min(1)),

  DB_HOST: z.string().min(1).default('localhost'),
  DB_PORT: z.coerce.number().int().positive().default(5432),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  DB_NAME: z.string().min(1),
  DB_SSL: z.stringbool().default(false),

  /** Tempo sem uso que encerra a sessão: cada requisição renova o prazo. */
  SESSION_IDLE_TTL: duration('SESSION_IDLE_TTL').default('2h'),
  /** Validade máxima da sessão, mesmo em uso: depois dela, login de novo. */
  SESSION_ABSOLUTE_TTL: duration('SESSION_ABSOLUTE_TTL').default('12h'),

  THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),

  ADMIN_NAME: z.string().min(1).default('Administrador'),
  ADMIN_EMAIL: optional(z.email()),
  ADMIN_PASSWORD: optional(z.string().min(8)),

  /** Cria as contas de desenvolvimento (admin/admin, testerA e testerB). */
  SEED_DEV_USERS: z.stringbool().default(false),

  /** Permite que qualquer pessoa crie uma conta de usuário comum na tela de login. */
  SIGNUP_ENABLED: z.stringbool().default(false),

  /**
   * Endereço público da Central: o `iss` dos tokens do login único. É o que o
   * navegador e as aplicações integradas usam (veja INTEGRACAO.md).
   */
  OIDC_ISSUER: z
    .string()
    .default('http://localhost:8080')
    .refine(
      (value) => isSecureUrl(value) && new URL(value).origin === value,
      'OIDC_ISSUER deve ser só o endereço, com https:// e sem barra no fim (http:// apenas em localhost)',
    ),
  /** Cifra as chaves de assinatura no banco e assina os cookies do login único. */
  OIDC_SECRET: optional(
    z.string().min(32, 'OIDC_SECRET precisa de pelo menos 32 caracteres'),
  ),
  /**
   * Nome que leva ao `localhost` do computador quando a API roda num container
   * (lá dentro, `localhost` é o próprio container). Vazio fora do Docker.
   */
  LOCALHOST_GATEWAY: optional(z.string().min(1)),
});

/**
 * Regras entre variáveis: prazos da sessão coerentes e, em produção, nada de
 * contas de teste.
 */
const checkedEnvSchema = baseEnvSchema.superRefine((env, ctx) => {
  const idle = durationToMs(env.SESSION_IDLE_TTL);
  if (idle <= SESSION_TOUCH_INTERVAL_MS) {
    ctx.addIssue({
      code: 'custom',
      path: ['SESSION_IDLE_TTL'],
      message: 'SESSION_IDLE_TTL precisa ser maior que 1 minuto (ex.: 30m)',
    });
  }
  if (idle > durationToMs(env.SESSION_ABSOLUTE_TTL)) {
    ctx.addIssue({
      code: 'custom',
      path: ['SESSION_IDLE_TTL'],
      message:
        'SESSION_IDLE_TTL não pode ser maior que SESSION_ABSOLUTE_TTL, a validade máxima da sessão',
    });
  }

  if (env.NODE_ENV !== 'production') return;
  if (env.SEED_DEV_USERS) {
    ctx.addIssue({
      code: 'custom',
      path: ['SEED_DEV_USERS'],
      message:
        'SEED_DEV_USERS cria contas com senhas fracas e não é permitido com NODE_ENV=production',
    });
  }
  if (!env.OIDC_SECRET || env.OIDC_SECRET === DEV_OIDC_SECRET) {
    ctx.addIssue({
      code: 'custom',
      path: ['OIDC_SECRET'],
      message:
        'OIDC_SECRET é obrigatório com NODE_ENV=production (gere com: openssl rand -base64 32)',
    });
  }
});

type LanSettings = { LAN_HOST?: string; HTTPS_PORT: number };

/** O endereço da Central na rede local, ou `null` se ela não está aberta à rede. */
export const lanUrl = ({ LAN_HOST, HTTPS_PORT }: LanSettings) =>
  LAN_HOST ? `https://${LAN_HOST}:${HTTPS_PORT}` : null;

export const envSchema = checkedEnvSchema.transform((env) => {
  // O endereço da rede local é deste site: não depende de alguém lembrar de o pôr na lista.
  const lan = lanUrl(env);
  return lan ? { ...env, CORS_ORIGINS: [...env.CORS_ORIGINS, lan] } : env;
});

export type Env = z.infer<typeof envSchema>;

/** O segredo do login único; fora de produção, um valor fixo se faltar. */
export function oidcSecret(config: ConfigService<Env, true>): string {
  return config.get('OIDC_SECRET', { infer: true }) ?? DEV_OIDC_SECRET;
}

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(
      `Configuração inválida no .env:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
