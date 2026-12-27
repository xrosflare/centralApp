import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../users/user.entity.js';

@Entity({ name: 'systems' })
export class System {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('uq_systems_name', { unique: true })
  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  /** Endereço para onde a Central redireciona (somente http/https). */
  @Column({ type: 'varchar', length: 2048 })
  url: string;

  /** Imagem opcional exibida no card do sistema (somente http/https). */
  @Column({ name: 'icon_url', type: 'varchar', length: 2048, nullable: true })
  iconUrl: string | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  /**
   * Identificação do sistema no login único. Preenchido: sistema integrado, que
   * entra pela Central. Nulo: sistema do tipo link, só um endereço no portal.
   */
  @Index('uq_systems_client_id', { unique: true })
  @Column({ name: 'client_id', type: 'varchar', length: 60, nullable: true })
  clientId: string | null;

  /** SHA-256 do segredo do cliente. Nunca é carregado por padrão. */
  @Column({
    name: 'client_secret_hash',
    type: 'text',
    nullable: true,
    select: false,
  })
  clientSecretHash: string | null;

  /** Endereços para onde a Central pode devolver o login (lista exata). */
  @Column({ name: 'redirect_uris', type: 'text', array: true, default: '{}' })
  redirectUris: string[];

  /** Endereços para onde o navegador pode voltar depois de sair. */
  @Column({
    name: 'post_logout_redirect_uris',
    type: 'text',
    array: true,
    default: '{}',
  })
  postLogoutRedirectUris: string[];

  /** Onde a Central avisa a aplicação que a sessão acabou. */
  @Column({ name: 'backchannel_logout_uri', type: 'text', nullable: true })
  backchannelLogoutUri: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @ManyToMany(() => User, (user) => user.systems)
  users: User[];
}
