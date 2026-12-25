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

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @ManyToMany(() => User, (user) => user.systems)
  users: User[];
}
