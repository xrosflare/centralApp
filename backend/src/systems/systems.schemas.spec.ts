import { createSystemSchema, integrationSchema } from './systems.schemas.js';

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

describe('integrationSchema', () => {
  const valid = {
    redirectUris: ['http://localhost:8090/api/auth/oidc/central/callback'],
    postLogoutRedirectUris: ['https://habitos.exemplo.com/saiu'],
    backchannelLogoutUri: 'http://localhost:8090/api/auth/backchannel-logout',
  };

  it('aceita http no localhost e https em qualquer lugar', () => {
    expect(integrationSchema.parse(valid)).toEqual(valid);
  });

  it('tira endereços repetidos e campos que a Central gera', () => {
    const [url] = valid.redirectUris;

    expect(
      integrationSchema.parse({
        ...valid,
        redirectUris: [url, url],
        clientId: 'escolhido',
        clientSecret: 'escolhido',
      }),
    ).toEqual(valid);
  });

  it.each([
    ['http://habitos.exemplo.com/callback', 'Use https://'],
    ['javascript:alert(1)', 'Informe uma URL'],
    ['http://localhost:8090/#/callback', 'não pode ter #'],
  ])('recusa o retorno %s', (url, message) => {
    const result = integrationSchema.safeParse({
      ...valid,
      redirectUris: [url],
    });

    expect(result.success).toBe(false);
    expect(JSON.stringify(result.error?.issues)).toContain(message);
  });

  it('exige pelo menos um retorno do login; o da saída é opcional', () => {
    const without = { ...valid, redirectUris: [], postLogoutRedirectUris: [] };

    const result = integrationSchema.safeParse(without);

    expect(result.error?.issues.map(({ message }) => message)).toEqual([
      'Informe pelo menos um endereço de retorno do login',
    ]);
  });
});
