import { deriveKey } from '../common/secrets.js';
import type { SigningKey } from './signing-key.entity.js';
import {
  decryptJwk,
  encryptJwk,
  KEEP_RETIRED_MS,
  ROTATE_AFTER_MS,
  SigningKeysService,
} from './signing-keys.service.js';

const NOW = Date.UTC(2026, 11, 26);

/** Tabela de chaves em memória; `secret` é o OIDC_SECRET de quem lê. */
function setup(rows: SigningKey[] = [], secret = 's'.repeat(32)) {
  const repository = {
    delete: vi.fn(({ createdAt }: { createdAt: { value: Date } }) => {
      const kept = rows.filter((row) => row.createdAt >= createdAt.value);
      rows.splice(0, rows.length, ...kept);
      return Promise.resolve({ affected: 0 });
    }),
    find: vi.fn(() =>
      Promise.resolve(
        [...rows].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
      ),
    ),
    insert: vi.fn((row: SigningKey) => {
      rows.push(row);
      return Promise.resolve();
    }),
  };
  const service = new SigningKeysService(
    repository as never,
    { get: () => secret } as never,
  );
  return { service, rows };
}

describe('SigningKeysService', () => {
  it('cria a primeira chave e reaproveita nas próximas vezes', async () => {
    const { service, rows } = setup();

    const [first] = await service.load(NOW);
    const again = await service.load(NOW + 1000);

    expect(first).toMatchObject({ kty: 'EC', alg: 'ES256', use: 'sig' });
    expect(again).toEqual([first]);
    expect(rows).toHaveLength(1);
  });

  it('guarda a chave privada cifrada', async () => {
    const { service, rows } = setup();

    const [jwk] = await service.load(NOW);

    expect(rows[0].encryptedJwk).not.toContain(jwk.d!);
    expect(rows[0].encryptedJwk).not.toContain('kty');
  });

  it('troca a chave aos 90 dias e mantém a antiga publicada', async () => {
    const { service } = setup();
    const [old] = await service.load(NOW);

    const keys = await service.load(NOW + ROTATE_AFTER_MS);

    expect(keys).toHaveLength(2);
    expect(keys[0].kid).not.toBe(old.kid);
    expect(keys[1]).toEqual(old);
  });

  it('descarta a chave antiga depois do prazo de conferência', async () => {
    const { service, rows } = setup();
    const [old] = await service.load(NOW);
    const [current] = await service.load(NOW + ROTATE_AFTER_MS);

    const keys = await service.load(
      NOW + ROTATE_AFTER_MS + KEEP_RETIRED_MS + 1,
    );

    expect(keys.map(({ kid }) => kid)).toEqual([current.kid]);
    expect(rows.map(({ kid }) => kid)).not.toContain(old.kid);
  });

  it('com outro OIDC_SECRET, ignora a chave que não abre e cria outra', async () => {
    const rows: SigningKey[] = [];
    const [old] = await setup(rows).service.load(NOW);

    const keys = await setup(rows, 'outro'.repeat(8)).service.load(NOW + 1000);

    expect(keys).toHaveLength(1);
    expect(keys[0].kid).not.toBe(old.kid);
  });
});

describe('encryptJwk', () => {
  it('recusa um texto cifrado que foi alterado', async () => {
    const key = deriveKey('x'.repeat(32), 'teste');
    const [jwk] = await setup().service.load(NOW);
    const [iv, tag, data] = encryptJwk(jwk, key).split('.');
    const changed = Buffer.from(data, 'base64url');
    changed[0] ^= 1;

    expect(decryptJwk([iv, tag, data].join('.'), key)).toEqual(jwk);
    expect(() =>
      decryptJwk([iv, tag, changed.toString('base64url')].join('.'), key),
    ).toThrow();
  });
});
