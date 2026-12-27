import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * O que o `oidc-provider` precisa lembrar: sessões, códigos, tokens e logins
 * em andamento. O valor que vale como credencial (o do cookie, do code ou do
 * token) nunca é gravado: `id` é o SHA-256 dele.
 */
@Entity({ name: 'oidc_payloads' })
@Index('idx_oidc_payloads_uid', ['uid'])
@Index('idx_oidc_payloads_grant_id', ['grantId'])
@Index('idx_oidc_payloads_central_session_id', ['centralSessionId'])
@Index('idx_oidc_payloads_expires_at', ['expiresAt'])
export class OidcPayload {
  /** Tipo do registro (`Session`, `RefreshToken`, `Interaction`...). */
  @PrimaryColumn({ type: 'varchar', length: 40 })
  model: string;

  @PrimaryColumn({ type: 'text' })
  id: string;

  @Column({ type: 'jsonb' })
  payload: Record<string, unknown>;

  /** Id estável de uma sessão: os tokens apontam para ele. */
  @Column({ type: 'text', nullable: true })
  uid: string | null;

  @Column({ name: 'grant_id', type: 'text', nullable: true })
  grantId: string | null;

  /**
   * Sessão da Central (`sessions.id`) de onde esta sessão nasceu. Sem chave
   * estrangeira: quando a da Central some, esta linha ainda diz quem avisar.
   */
  @Column({ name: 'central_session_id', type: 'text', nullable: true })
  centralSessionId: string | null;

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt: Date | null;
}
