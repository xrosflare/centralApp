import type { IncomingMessage } from 'node:http';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { SESSION_COOKIE } from '../auth/session-auth.provider.js';
import { sha256 } from '../common/secrets.js';
import { durationToMs, type Env } from '../config/env.js';

/** O `Set-Cookie` que apaga a sessão da Central neste navegador. */
export const CLEAR_SESSION_COOKIE = `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;

/** Id (hash do cookie) da sessão da Central que veio na requisição. */
export function centralSessionId(
  request: Pick<IncomingMessage, 'headers'> | undefined,
): string | null {
  const prefix = `${SESSION_COOKIE}=`;
  const cookie = request?.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  return cookie ? sha256(cookie.slice(prefix.length)) : null;
}

/**
 * Consulta a sessão da Central pelo id, para o login único: a sessão de cada
 * aplicação só vale enquanto esta valer. Abrir e encerrar o login do navegador
 * continua com o `@nestjs/authentication`.
 */
@Injectable()
export class CentralSessions {
  readonly idleSeconds: number;

  constructor(
    private readonly dataSource: DataSource,
    config: ConfigService<Env, true>,
  ) {
    this.idleSeconds =
      durationToMs(config.get('SESSION_IDLE_TTL', { infer: true })) / 1000;
  }

  /** A sessão existe, está no prazo e é de um usuário ativo. */
  async isLive(id: string | null): Promise<boolean> {
    if (!id) return false;
    const rows: unknown[] = await this.dataSource.query(
      `SELECT 1 FROM ${LIVE_SESSIONS} WHERE s.id = $2`,
      [this.idleSeconds, id],
    );
    return rows.length > 0;
  }

  /**
   * Usar uma aplicação também é usar a Central: quando ela renova o acesso, o
   * prazo sem uso da sessão central recomeça. A validade máxima não muda. O registro
   * vem depois da resposta e pode atrasar: sessão já vencida continua vencida.
   */
  async touchByUid(uid: string): Promise<void> {
    await this.dataSource.query(
      `UPDATE sessions s SET last_active_at = now()
         FROM oidc_payloads p
        WHERE p.model = 'Session' AND p.uid = $1
          AND s.id = p.central_session_id AND s.last_active_at < now()
          AND s.last_active_at > now() - make_interval(secs => $2)`,
      [uid, this.idleSeconds],
    );
  }

  async end(id: string): Promise<void> {
    await this.dataSource.query('DELETE FROM sessions WHERE id = $1', [id]);
  }
}

/**
 * Sessões da Central que ainda valem (`s`), com o usuário ativo (`u`). O `$1` é
 * o tempo sem uso, em segundos. Mesma regra do `SessionService` do pacote.
 */
export const LIVE_SESSIONS = `sessions s
  JOIN users u ON u.id::text = s.user_id AND u.is_active
   AND s.expires_at > now()
   AND s.last_active_at > now() - make_interval(secs => $1)`;
