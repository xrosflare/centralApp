import { MAX_ACCOUNTS, missingAccountsSchema } from './accounts.schemas.js';

const SUB = '0b8f9a52-3c1d-4e6f-8a7b-9c0d1e2f3a4b';
const errorOf = (body: unknown) =>
  missingAccountsSchema.safeParse(body).error?.issues.map((i) => i.message);

describe('missingAccountsSchema', () => {
  it('põe os ids em minúsculas, como no banco', () => {
    expect(missingAccountsSchema.parse({ subs: [SUB.toUpperCase()] })).toEqual({
      subs: [SUB],
    });
  });

  it.each([
    ['lista vazia', { subs: [] }, 'Informe ao menos um sub'],
    ['id que não é UUID', { subs: ['ana'] }, 'Cada sub deve ser um UUID'],
    [
      'lista grande demais',
      { subs: Array<string>(MAX_ACCOUNTS + 1).fill(SUB) },
      'Informe no máximo 1000 por vez',
    ],
  ])('recusa %s', (_name, body, message) => {
    expect(errorOf(body)).toEqual([message]);
  });
});
