import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * Sessão de login no servidor. O cookie leva um token aleatório; aqui fica só
 * o SHA-256 dele (`id`), então ler a tabela não dá acesso a nenhuma sessão.
 * Sair apaga a linha, e a sessão deixa de valer na hora.
 */
@Entity({ name: 'sessions' })
@Index('idx_sessions_user_id', ['userId'])
@Index('idx_sessions_expires_at', ['expiresAt'])
export class SessionEntity {
  @PrimaryColumn({ type: 'text' })
  id: string;

  /**
   * Id do usuário. Texto, sem chave estrangeira: o contrato de testes do
   * pacote usa ids que não são UUID, e um usuário excluído já tem a sessão
   * recusada no `SessionAuth` (e apagada) na requisição seguinte.
   */
  @Column({ name: 'user_id', type: 'text' })
  userId: string;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  /** Validade absoluta: o uso nunca estende a sessão além dela. */
  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  /** Último uso, para o tempo máximo sem atividade. */
  @Column({ name: 'last_active_at', type: 'timestamptz' })
  lastActiveAt: Date;

  /** Estado do segundo fator ('pending' | 'verified'), se um dia for ativado. */
  @Column({ type: 'text', nullable: true })
  mfa: 'pending' | 'verified' | null;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, unknown> | null;
}
