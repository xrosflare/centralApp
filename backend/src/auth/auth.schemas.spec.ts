import { signupSchema } from './auth.schemas.js';

const valid = {
  name: 'Ana Souza',
  username: 'Ana.Souza',
  email: 'Ana@Example.com',
  password: 'senhaForte123',
};

describe('signupSchema', () => {
  it('normaliza usuário e e-mail para minúsculas', () => {
    expect(signupSchema.parse(valid)).toEqual({
      ...valid,
      username: 'ana.souza',
      email: 'ana@example.com',
    });
  });

  it('descarta papel, ativação e sistemas enviados no corpo', () => {
    const parsed = signupSchema.parse({
      ...valid,
      role: 'admin',
      isActive: false,
      systemIds: ['3f1c2a4e-8b7d-4c1e-9a2b-1d2e3f4a5b6c'],
    });

    expect(parsed).not.toHaveProperty('role');
    expect(parsed).not.toHaveProperty('isActive');
    expect(parsed).not.toHaveProperty('systemIds');
  });

  it('exige nome de usuário', () => {
    const { username: _username, ...withoutUsername } = valid;
    expect(signupSchema.safeParse(withoutUsername).success).toBe(false);
  });

  it('aplica a política de senha forte', () => {
    expect(
      signupSchema.safeParse({ ...valid, password: '12345' }).success,
    ).toBe(false);
    expect(
      signupSchema.safeParse({ ...valid, password: 'somenteletras' }).success,
    ).toBe(false);
  });
});
