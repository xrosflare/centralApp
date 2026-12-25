import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type SessionRecord,
  type SessionStore,
} from '@nestjs/authentication';
import { DataSource, LessThan, LessThanOrEqual } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity.js';
import { SessionEntity } from './session.entity.js';

/** A linha do banco no formato do pacote: campos nulos viram ausentes. */
function toRecord(row: SessionEntity): SessionRecord {
  const { mfa, metadata, ...rest } = row;
  return {
    ...rest,
    ...(mfa ? { mfa } : {}),
    ...(metadata ? { metadata } : {}),
  };
}

/**
 * Guarda as sessões de login no PostgreSQL (tabela `sessions`), para que
 * sobrevivam a um restart da API e possam ser encerradas no servidor.
 * Segue o contrato `SessionStore` do `@nestjs/authentication`, conferido pelo
 * `test/session.store.e2e-spec.ts`.
 */
@Injectable()
export class TypeOrmSessionStore implements SessionStore {
  constructor(
    private readonly dataSource: DataSource,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this });
  }

  private get repo() {
    return this.dataSource.getRepository(SessionEntity);
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const row = await this.repo.findOneBy({ id });
    return row ? toRecord(row) : undefined;
  }

  async createSession(record: SessionRecord): Promise<void> {
    const row: SessionEntity = {
      id: record.id,
      userId: record.userId,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      lastActiveAt: record.lastActiveAt,
      mfa: record.mfa ?? null,
      metadata: record.metadata ?? null,
    };
    // O tipo de `insert()` não entende `Record<string, unknown>` numa coluna
    // jsonb; a linha acima já está conferida contra a entidade.
    await this.repo.insert(row as QueryDeepPartialEntity<SessionEntity>);
    // Aproveita o login para apagar as sessões que já passaram da validade
    // absoluta: a tabela não cresce sem limite.
    await this.repo.delete({ expiresAt: LessThanOrEqual(record.createdAt) });
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    // Uma escrita condicional: só avança, e nunca recria uma sessão apagada.
    await this.repo.update(
      { id, lastActiveAt: LessThan(lastActiveAt) },
      { lastActiveAt },
    );
  }

  async deleteSession(id: string): Promise<boolean> {
    const { affected } = await this.repo.delete({ id });
    return (affected ?? 0) > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.repo.findBy({ userId });
    return rows.map(toRecord);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.repo.delete({ userId });
  }
}
