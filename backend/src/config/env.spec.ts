import { DEV_JWT_SECRET, envSchema } from './env.js';

const base = {
  DB_USER: 'central',
  DB_PASSWORD: 'central',
  DB_NAME: 'central_app',
  JWT_SECRET: 'x'.repeat(48),
};

describe('envSchema', () => {
  it('aceita a configuração de desenvolvimento dos .env.example', () => {
    const result = envSchema.safeParse({
      ...base,
      NODE_ENV: 'development',
      JWT_SECRET: DEV_JWT_SECRET,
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

  it('recusa o segredo de exemplo em produção', () => {
    const result = envSchema.safeParse({
      ...base,
      NODE_ENV: 'production',
      JWT_SECRET: DEV_JWT_SECRET,
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(['JWT_SECRET']);
  });

  it('exige JWT_SECRET com pelo menos 32 caracteres', () => {
    expect(envSchema.safeParse({ ...base, JWT_SECRET: '' }).success).toBe(
      false,
    );
  });

  it('aceita produção com segredo próprio e sem contas de teste', () => {
    const result = envSchema.safeParse({ ...base, NODE_ENV: 'production' });
    expect(result.success).toBe(true);
  });
});
