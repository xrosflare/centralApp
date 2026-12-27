import { Injectable } from '@nestjs/common';
import {
  Provider,
  errors,
  type Adapter,
  type AdapterPayload,
} from 'oidc-provider';
import { DataSource } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity.js';
import { sha256 } from '../common/secrets.js';
import { SystemsService } from '../systems/systems.service.js';
import {
  centralSessionId,
  CentralSessions,
  LIVE_SESSIONS,
} from './central-sessions.service.js';
import { OidcPayload } from './oidc-payload.entity.js';

/** Uma sessão de aplicação que acabou e ainda precisa ser avisada. */
export interface EndedLogin {
  userId: string;
  clientId: string;
  /** Id da sessão que a aplicação conhece (`sid` do ID token). */
  sid: string;
}

type Authorizations = Record<string, { sid?: string; grantId?: string }>;

interface EndedRow {
  payload: { accountId?: string; authorizations?: Authorizations };
}

interface LostRow {
  id: string;
  userId: string;
  clientId: string;
  sid: string | null;
  grantId: string | null;
}

/** `UPDATE`/`DELETE ... RETURNING` no TypeORM devolve `[linhas, quantidade]`. */
function returned<T>(result: unknown): T[] {
  return (result as [T[], number])[0];
}

/**
 * Guarda no PostgreSQL o que o `oidc-provider` precisa lembrar, e descobre
 * quais sessões de aplicação perderam a validade.
 *
 * A regra que faz a sessão ser uma só está aqui: a sessão do provedor nasce
 * presa à sessão da Central (`central_session_id`) e só é encontrada enquanto
 * aquela valer. Como os tokens das aplicações dependem da sessão do provedor,
 * tudo cai junto.
 */
@Injectable()
export class OidcStore {
  constructor(
    private readonly dataSource: DataSource,
    private readonly central: CentralSessions,
    private readonly systems: SystemsService,
  ) {}

  adapterFor(model: string): Adapter {
    if (model === 'Client') return this.clients();
    return {
      upsert: (id, payload, expiresIn) =>
        this.upsert(model, id, payload, expiresIn),
      find: (id) => this.find(model, id),
      findByUid: (uid) => this.findByUid(model, uid),
      // Só o fluxo de dispositivos usa, e ele fica desligado.
      findByUserCode: () => Promise.resolve(undefined),
      consume: (id) => this.consume(model, id),
      destroy: async (id) => {
        await this.repo.delete({ model, id: sha256(id) });
      },
      revokeByGrantId: async (grantId) => {
        await this.repo.delete({ model, grantId });
      },
    };
  }

  /**
   * Retira as sessões que acabaram na Central (saída, prazo vencido, usuário
   * desativado ou excluído) e diz quem avisar. Apagar e ler são o mesmo
   * comando: duas execuções juntas nunca avisam a mesma sessão duas vezes.
   */
  async takeEnded(): Promise<EndedLogin[]> {
    const rows = returned<EndedRow>(
      await this.dataSource.query(
        `DELETE FROM oidc_payloads p
          WHERE p.model = 'Session'
            AND NOT EXISTS (
              SELECT 1 FROM ${LIVE_SESSIONS} WHERE s.id = p.central_session_id
            )
          RETURNING p.payload`,
        [this.central.idleSeconds],
      ),
    );

    const logins = rows.flatMap(({ payload }) =>
      Object.entries(payload.authorizations ?? {}).map(
        ([clientId, { sid, grantId }]) => ({
          userId: payload.accountId,
          clientId,
          sid,
          grantId,
        }),
      ),
    );
    await this.revokeGrants(logins.map(({ grantId }) => grantId));
    return logins.flatMap(({ userId, clientId, sid }) =>
      userId && sid ? [{ userId, clientId, sid }] : [],
    );
  }

  /**
   * Retira de sessões ainda abertas as aplicações que o usuário não pode mais
   * usar: acesso removido, sistema inativo ou prestes a sair (`closing`).
   */
  async takeRevoked(closing?: string): Promise<EndedLogin[]> {
    const lost: LostRow[] = await this.dataSource.query(
      `SELECT p.id, u.id AS "userId", k.client_id AS "clientId",
              p.payload #>> ARRAY['authorizations', k.client_id, 'sid'] AS sid,
              p.payload #>> ARRAY['authorizations', k.client_id, 'grantId'] AS "grantId"
         FROM oidc_payloads p
         JOIN sessions s ON s.id = p.central_session_id
         JOIN users u ON u.id::text = s.user_id
        CROSS JOIN LATERAL jsonb_object_keys(p.payload -> 'authorizations') AS k(client_id)
        WHERE p.model = 'Session'
          AND (k.client_id = $1 OR NOT EXISTS (
            SELECT 1 FROM systems y
             WHERE y.client_id = k.client_id AND y.is_active
               AND (u.role = 'admin' OR EXISTS (
                 SELECT 1 FROM user_systems us
                  WHERE us.user_id = u.id AND us.system_id = y.id
               ))
          ))`,
      [closing ?? null],
    );

    const taken: LostRow[] = [];
    for (const row of lost) {
      const removed = returned(
        await this.dataSource.query(
          `UPDATE oidc_payloads
              SET payload = payload #- ARRAY['authorizations', $2::text]
            WHERE model = 'Session' AND id = $1
              AND payload #> ARRAY['authorizations', $2::text] IS NOT NULL
            RETURNING id`,
          [row.id, row.clientId],
        ),
      );
      if (removed.length > 0) taken.push(row);
    }
    await this.revokeGrants(taken.map(({ grantId }) => grantId));
    return taken.flatMap(({ userId, clientId, sid }) =>
      sid ? [{ userId, clientId, sid }] : [],
    );
  }

  /** Apaga o que venceu. As sessões ficam para o `takeEnded`, que avisa antes. */
  async purgeExpired(): Promise<void> {
    await this.dataSource.query(
      `DELETE FROM oidc_payloads WHERE model <> 'Session' AND expires_at < now()`,
    );
  }

  private get repo() {
    return this.dataSource.getRepository(OidcPayload);
  }

  /** Os clientes são os sistemas integrados, cadastrados na administração. */
  private clients(): Adapter {
    const readOnly = () =>
      Promise.reject(new Error('Clientes são cadastrados na administração'));
    return {
      find: (clientId) => this.systems.findClient(clientId),
      findByUid: () => Promise.resolve(undefined),
      findByUserCode: () => Promise.resolve(undefined),
      upsert: readOnly,
      consume: readOnly,
      destroy: readOnly,
      revokeByGrantId: readOnly,
    };
  }

  private async upsert(
    model: string,
    id: string,
    payload: AdapterPayload,
    expiresIn?: number,
  ): Promise<void> {
    // O `jti` é a própria credencial: fica fora do banco e volta no `find`.
    const { jti: _credential, ...stored } = payload;
    const row: OidcPayload = {
      model,
      id: sha256(id),
      payload: stored,
      uid: payload.uid ?? null,
      grantId: payload.grantId ?? null,
      centralSessionId:
        model === 'Session' ? centralSessionId(Provider.ctx?.req) : null,
      expiresAt: expiresIn ? new Date(Date.now() + expiresIn * 1000) : null,
    };
    await this.repo.upsert(row as QueryDeepPartialEntity<OidcPayload>, [
      'model',
      'id',
    ]);
  }

  private async find(
    model: string,
    id: string,
  ): Promise<AdapterPayload | undefined> {
    const row = await this.repo.findOneBy({ model, id: sha256(id) });
    if (!row) return undefined;
    if (model === 'Session') {
      // Só vale junto com a sessão da Central que está neste navegador: depois
      // de sair ou trocar de usuário, o cookie do provedor sozinho não abre nada.
      const current = centralSessionId(Provider.ctx?.req);
      if (!current || row.centralSessionId !== current) return undefined;
      if (!(await this.central.isLive(current))) return undefined;
    }
    return { ...row.payload, jti: id };
  }

  /** Chamado para conferir se a sessão de um token (ou de um login) ainda vale. */
  private async findByUid(
    model: string,
    uid: string,
  ): Promise<AdapterPayload | undefined> {
    const row = await this.repo.findOneBy({ model, uid });
    if (!row || !(await this.central.isLive(row.centralSessionId))) {
      return undefined;
    }
    return row.payload;
  }

  private async consume(model: string, id: string): Promise<void> {
    const taken = returned(
      await this.dataSource.query(
        `UPDATE oidc_payloads
            SET payload = payload || jsonb_build_object('consumed', $3::bigint)
          WHERE model = $1 AND id = $2 AND NOT jsonb_exists(payload, 'consumed')
          RETURNING id`,
        [model, sha256(id), Math.floor(Date.now() / 1000)],
      ),
    );
    // Duas trocas do mesmo code ao mesmo tempo: só a primeira leva.
    if (taken.length === 0) throw new errors.InvalidGrant('already used');
  }

  private async revokeGrants(ids: (string | null | undefined)[]) {
    for (const grantId of ids) {
      if (!grantId) continue;
      await this.repo.delete({ grantId });
      await this.repo.delete({ model: 'Grant', id: sha256(grantId) });
    }
  }
}
