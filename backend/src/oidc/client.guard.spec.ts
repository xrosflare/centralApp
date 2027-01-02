import { readBasic } from './client.guard.js';

const basic = (text: string) => `Basic ${Buffer.from(text).toString('base64')}`;

describe('readBasic', () => {
  it('lê o id e o segredo, mesmo com sinais', () => {
    expect(readBasic(basic('habitos:a%3Ab%2Bc'))).toEqual(['habitos', 'a:b+c']);
  });

  it.each([
    ['sem cabeçalho', undefined],
    ['de outro tipo', 'Bearer abc'],
    ['sem os dois-pontos', basic('habitos')],
    ['sem id', basic(':segredo')],
    ['com código de URL quebrado', basic('habitos:%E0%A4%A')],
  ])('recusa %s', (_name, header) => {
    expect(readBasic(header)).toBeNull();
  });
});
