import {
  createHash,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

/** 256 bits aleatórios em base64url: segredos que uma pessoa copia e cola. */
export function randomSecret(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * SHA-256 em base64url, para guardar valores aleatórios longos (ids de sessão,
 * segredos de cliente). Com 256 bits de entropia, um hash lento não ajuda.
 */
export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('base64url');
}

/** Compara o segredo recebido com o hash guardado, em tempo constante. */
export function matchesSha256(value: string, hash: string): boolean {
  const actual = Buffer.from(sha256(value));
  const expected = Buffer.from(hash);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Chave de 256 bits própria de cada uso, derivada de um segredo só. */
export function deriveKey(secret: string, purpose: string): Buffer {
  return Buffer.from(hkdfSync('sha256', secret, '', purpose, 32));
}
