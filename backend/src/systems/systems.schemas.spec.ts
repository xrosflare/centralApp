import { createSystemSchema } from './systems.schemas.js';

describe('createSystemSchema', () => {
  const base = { name: 'Financeiro' };

  it.each(['http://localhost:4001', 'https://financeiro.example.com/app'])(
    'aceita a URL %s',
    (url) => {
      expect(createSystemSchema.safeParse({ ...base, url }).success).toBe(true);
    },
  );

  it.each([
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'ftp://arquivos.example.com',
    'não é url',
  ])('recusa a URL %s', (url) => {
    expect(createSystemSchema.safeParse({ ...base, url }).success).toBe(false);
  });

  it('recusa ícone com esquema perigoso', () => {
    const result = createSystemSchema.safeParse({
      ...base,
      url: 'https://financeiro.example.com',
      iconUrl: 'javascript:alert(1)',
    });
    expect(result.success).toBe(false);
  });
});
