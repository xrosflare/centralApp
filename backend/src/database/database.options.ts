import { join } from 'node:path';
import type { DataSourceOptions } from 'typeorm';
import { SessionEntity } from '../auth/session.entity.js';
import type { Env } from '../config/env.js';
import { OidcPayload } from '../oidc/oidc-payload.entity.js';
import { SigningKey } from '../oidc/signing-key.entity.js';
import { System } from '../systems/system.entity.js';
import { User } from '../users/user.entity.js';

export type DatabaseEnv = Pick<
  Env,
  'DB_HOST' | 'DB_PORT' | 'DB_USER' | 'DB_PASSWORD' | 'DB_NAME' | 'DB_SSL'
>;

/**
 * Opções compartilhadas entre a aplicação (TypeOrmModule) e a CLI do TypeORM
 * (data-source.ts), para que as migrations enxerguem exatamente o mesmo schema.
 */
export function buildDataSourceOptions(env: DatabaseEnv): DataSourceOptions {
  return {
    type: 'postgres',
    host: env.DB_HOST,
    port: env.DB_PORT,
    username: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    ssl: env.DB_SSL ? { rejectUnauthorized: true } : false,
    uuidExtension: 'pgcrypto',
    entities: [User, System, SessionEntity, OidcPayload, SigningKey],
    // Só as compiladas (dist/). Os testes e2e aplicam antes via `migration:run`.
    migrations: [join(import.meta.dirname, 'migrations', '*.js')],
    // Nunca sincronizar o schema automaticamente: alterações vão por migrations.
    synchronize: false,
  };
}
