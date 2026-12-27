import { durationToMs, envSchema, isSecureUrl } from './env.js';

const base = {
  DB_USER: 'central',
  DB_PASSWORD: 'central',
  DB_NAME: 'central_app',
};

describe('envSchema', () => {
  it('aceita a configuração de desenvolvimento dos .env.example', () => {
    const result = envSchema.safeParse({
      ...base,
      NODE_ENV: 'development',
      SEED_DEV_USERS: 'true',
      ADMIN_EMAIL: '',
      ADMIN_PASSWORD: '',
    });
    expect(result.success).toBe(true);
    expect(result.data?.SEED_DEV_USERS).toBe(true);
    expect(result.data?.ADMIN_EMAIL).toBeUndefined();
  });

  it('recusa contas de desenvolvimento em produção', () => {
    const result = envSchema.safeParse({
      ...base,
      NODE_ENV: 'production',
      SEED_DEV_USERS: 'true',
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(['SEED_DEV_USERS']);
  });

  it('aceita produção sem contas de teste e com o segredo do login único', () => {
    const result = envSchema.safeParse({
      ...base,
      NODE_ENV: 'production',
      OIDC_SECRET: 'x'.repeat(44),
    });
    expect(result.success).toBe(true);
  });

  describe('login único', () => {
    it('usa o endereço reservado da Central e dispensa o segredo no desenvolvimento', () => {
      const result = envSchema.parse({ ...base, OIDC_SECRET: '' });

      expect(result.OIDC_ISSUER).toBe('http://localhost:8080');
      expect(result.OIDC_SECRET).toBeUndefined();
      expect(result.LOCALHOST_GATEWAY).toBeUndefined();
    });

    it.each([undefined, '', 'central-apenas-para-desenvolvimento-local'])(
      'recusa produção com o segredo "%s"',
      (secret) => {
        const result = envSchema.safeParse({
          ...base,
          NODE_ENV: 'production',
          OIDC_SECRET: secret,
        });

        expect(result.success).toBe(false);
        expect(result.error?.issues[0].path).toEqual(['OIDC_SECRET']);
      },
    );

    it('recusa segredo curto', () => {
      const result = envSchema.safeParse({ ...base, OIDC_SECRET: 'curto' });

      expect(result.error?.issues[0].message).toContain('32 caracteres');
    });

    it.each([
      'http://central.exemplo.com',
      'https://central.exemplo.com/',
      'https://central.exemplo.com/portal',
      'localhost:8080',
      '',
    ])('recusa o issuer "%s"', (issuer) => {
      const result = envSchema.safeParse({ ...base, OIDC_ISSUER: issuer });

      expect(result.success).toBe(false);
      expect(result.error?.issues[0].path).toEqual(['OIDC_ISSUER']);
    });
  });

  it('ignora o JWT_SECRET de um .env antigo', () => {
    const result = envSchema.safeParse({ ...base, JWT_SECRET: 'qualquer' });
    expect(result.success).toBe(true);
    expect(result.data).not.toHaveProperty('JWT_SECRET');
  });

  describe('prazos da sessão', () => {
    it('usa 2h sem uso e 12h no máximo por padrão', () => {
      const result = envSchema.parse(base);

      expect(result.SESSION_IDLE_TTL).toBe('2h');
      expect(result.SESSION_ABSOLUTE_TTL).toBe('12h');
    });

    it('aceita prazos próprios', () => {
      const result = envSchema.parse({
        ...base,
        SESSION_IDLE_TTL: '30m',
        SESSION_ABSOLUTE_TTL: '7d',
      });

      expect(result.SESSION_IDLE_TTL).toBe('30m');
      expect(result.SESSION_ABSOLUTE_TTL).toBe('7d');
    });

    it.each(['8', '2 h', '0h', '-1h', '1y', '500ms'])(
      'recusa o formato "%s"',
      (value) => {
        const result = envSchema.safeParse({
          ...base,
          SESSION_IDLE_TTL: value,
        });

        expect(result.success).toBe(false);
        expect(result.error?.issues[0].path).toEqual(['SESSION_IDLE_TTL']);
      },
    );

    it('recusa tempo sem uso maior que a validade máxima', () => {
      const result = envSchema.safeParse({
        ...base,
        SESSION_IDLE_TTL: '1d',
        SESSION_ABSOLUTE_TTL: '12h',
      });

      expect(result.success).toBe(false);
      expect(result.error?.issues[0].message).toContain(
        'não pode ser maior que SESSION_ABSOLUTE_TTL',
      );
    });

    it('recusa tempo sem uso de 1 minuto ou menos', () => {
      const result = envSchema.safeParse({ ...base, SESSION_IDLE_TTL: '60s' });

      expect(result.success).toBe(false);
      expect(result.error?.issues[0].path).toEqual(['SESSION_IDLE_TTL']);
    });
  });
});

describe('isSecureUrl', () => {
  it.each([
    ['https://exemplo.com/x', true],
    ['http://localhost:8090/x', true],
    ['http://127.0.0.1', true],
    ['http://[::1]:3000', true],
    ['http://exemplo.com', false],
    ['http://localhost.exemplo.com', false],
    ['ftp://localhost', false],
    ['não é endereço', false],
  ])('%s → %s', (url, expected) => {
    expect(isSecureUrl(url)).toBe(expected);
  });
});

describe('durationToMs', () => {
  it.each([
    ['30s', 30_000],
    ['15m', 900_000],
    ['2h', 7_200_000],
    ['7d', 604_800_000],
    ['1w', 604_800_000],
  ] as const)('converte %s em %i ms', (value, expected) => {
    expect(durationToMs(value)).toBe(expected);
  });
});
