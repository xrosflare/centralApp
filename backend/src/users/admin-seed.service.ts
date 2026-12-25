import {
  ConflictException,
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { UsersService } from './users.service.js';

/**
 * Cria o primeiro administrador (ADMIN_EMAIL / ADMIN_PASSWORD do .env) quando
 * o banco ainda não tem nenhum usuário. Não faz nada nas inicializações seguintes.
 */
@Injectable()
export class AdminSeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminSeedService.name);

  constructor(
    private readonly users: UsersService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const email = this.config.get('ADMIN_EMAIL', { infer: true });
    const password = this.config.get('ADMIN_PASSWORD', { infer: true });
    if (!email || !password) return;
    if ((await this.users.count()) > 0) return;

    try {
      await this.users.create({
        name: this.config.get('ADMIN_NAME', { infer: true }),
        email: email.trim().toLowerCase(),
        password,
        role: 'admin',
      });
      this.logger.log(`Administrador inicial criado: ${email}`);
    } catch (error) {
      // Outra instância criou ao mesmo tempo.
      if (error instanceof ConflictException) return;
      throw error;
    }
  }
}
