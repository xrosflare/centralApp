import { createUserSchema, usernameSchema } from './users.schemas.js';

describe('usernameSchema', () => {
  it('normaliza para minúsculas', () => {
    expect(usernameSchema.parse(' TesterA ')).toBe('testera');
  });

  it.each(['ab', 'com espaço', 'tem@arroba', 'acentuação'])(
    'recusa "%s"',
    (value) => {
      expect(usernameSchema.safeParse(value).success).toBe(false);
    },
  );
});

describe('createUserSchema', () => {
  it('mantém as regras de força de senha para usuários criados pela API', () => {
    const result = createUserSchema.safeParse({
      name: 'Tester C',
      email: 'testerc@example.com',
      password: '12345',
    });
    expect(result.success).toBe(false);
  });
});
