import {
  createCipheriv,
  createDecipheriv,
  generateKeyPairSync,
  randomBytes,
  randomUUID,
  type JsonWebKey,
} from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { deriveKey } from '../common/secrets.js';
import { oidcSecret, type Env } from '../config/env.js';
import { SigningKey } from './signing-key.entity.js';

const DAY_MS = 86_400_000;
/** Idade em que a chave deixa de assinar e dá lugar a uma nova. */
export const ROTATE_AFTER_MS = 90 * DAY_MS;
/** Por quanto tempo a chave antiga continua publicada para conferir assinaturas. */
export const KEEP_RETIRED_MS = 30 * DAY_MS;

const ALGORITHM = 'aes-256-gcm';

export type SigningJwk = JsonWebKey & { kid: string; use: 'sig'; alg: 'ES256' };

export function encryptJwk(jwk: SigningJwk, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const data = Buffer.concat([
    cipher.update(JSON.stringify(jwk), 'utf8'),
    cipher.final(),
  ]);
  return [iv, cipher.getAuthTag(), data]
    .map((part) => part.toString('base64url'))
    .join('.');
}

export function decryptJwk(encrypted: string, key: Buffer): SigningJwk {
  const [iv, tag, data] = encrypted
    .split('.')
    .map((part) => Buffer.from(part, 'base64url'));
  const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: 16 });
  decipher.setAuthTag(tag);
  const text = Buffer.concat([decipher.update(data), decipher.final()]);
  return JSON.parse(text.toString('utf8')) as SigningJwk;
}

/**
 * Chaves ES256 que assinam os tokens da Central. São criadas sozinhas, trocadas
 * a cada 90 dias e guardadas cifradas; a pública sai no JWKS, e a privada nunca
 * deixa a Central.
 */
@Injectable()
export class SigningKeysService {
  private readonly logger = new Logger(SigningKeysService.name);
  private readonly key: Buffer;

  constructor(
    @InjectRepository(SigningKey) private readonly keys: Repository<SigningKey>,
    config: ConfigService<Env, true>,
  ) {
    this.key = deriveKey(oidcSecret(config), 'central-oidc-signing-keys');
  }

  /** As chaves em uso, a que assina primeiro. Cria uma nova quando é hora. */
  async load(now = Date.now()): Promise<SigningJwk[]> {
    await this.keys.delete({
      createdAt: LessThan(new Date(now - ROTATE_AFTER_MS - KEEP_RETIRED_MS)),
    });

    const rows = await this.keys.find({ order: { createdAt: 'DESC' } });
    const usable = rows.flatMap((row) => {
      try {
        return [{ jwk: decryptJwk(row.encryptedJwk, this.key), row }];
      } catch {
        this.logger.warn(
          `A chave ${row.kid} não abre com o OIDC_SECRET atual e será ignorada (o segredo mudou?)`,
        );
        return [];
      }
    });

    const newest = usable.at(0)?.row.createdAt.getTime();
    if (newest !== undefined && now - newest < ROTATE_AFTER_MS) {
      return usable.map(({ jwk }) => jwk);
    }
    return [await this.create(now), ...usable.map(({ jwk }) => jwk)];
  }

  private async create(now: number): Promise<SigningJwk> {
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const jwk: SigningJwk = {
      ...privateKey.export({ format: 'jwk' }),
      kid: randomUUID(),
      use: 'sig',
      alg: 'ES256',
    };
    await this.keys.insert({
      kid: jwk.kid,
      encryptedJwk: encryptJwk(jwk, this.key),
      createdAt: new Date(now),
    });
    this.logger.log(`Nova chave de assinatura: ${jwk.kid}`);
    return jwk;
  }
}
