/**
 * Contrato do store de sessões (`TypeOrmSessionStore`) contra o PostgreSQL do
 * .env, com os casos oficiais do @nestjs/authentication, inclusive os de
 * concorrência (logout, rotação e uso da mesma sessão ao mesmo tempo).
 * Requer o banco rodando (`npm run db:up` na raiz).
 */
import type { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { DataSource, Like } from 'typeorm';
import { SessionEntity } from '../src/auth/session.entity.js';
import { TypeOrmSessionStore } from '../src/auth/session.store.js';
import { validateEnv } from '../src/config/env.js';
import { buildDataSourceOptions } from '../src/database/database.options.js';

try {
  process.loadEnvFile('.env');
} catch {
  // Variáveis já definidas no ambiente.
}

/** Os casos do contrato usam ids de usuário `user-<uuid>`; os reais são UUID. */
const CONTRACT_USERS = Like('user-%');

describe('TypeOrmSessionStore (contrato do @nestjs/authentication)', () => {
  const dataSource = new DataSource({
    ...buildDataSourceOptions(validateEnv(process.env)),
    // Pool com folga para que as chamadas concorrentes corram de verdade.
    extra: { max: 10 },
  });
  let store: TypeOrmSessionStore;

  beforeAll(async () => {
    await dataSource.initialize();
    // O contrato chama o store direto; o registro no módulo não importa aqui.
    const storage = { registerSource: vi.fn() };
    store = new TypeOrmSessionStore(
      dataSource,
      storage as unknown as AuthenticationStorage,
    );
    expect(storage.registerSource).toHaveBeenCalledWith({ sessions: store });
  });

  afterAll(async () => {
    // Só as sessões criadas pelo contrato: as de quem desenvolve ficam.
    await dataSource
      .getRepository(SessionEntity)
      .delete({ userId: CONTRACT_USERS });
    await dataSource.destroy();
  });

  const cases = authenticationStoreContract(() => ({ sessions: store }), {
    contracts: ['sessions'],
    concurrent: true,
  });

  it.each(cases.map((c) => [c.name, c] as const))('%s', async (_name, c) => {
    await c.run();
  });
});
