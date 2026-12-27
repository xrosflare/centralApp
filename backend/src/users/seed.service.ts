import {
  ConflictException,
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { DEV_USERS } from './dev-users.js';
import { UsersService } from './users.service.js';

/**
 * Usuários criados ao iniciar a API:
 * - SEED_DEV_USERS=true: garante as contas de desenvolvimento (admin, testerA,
 *   testerB) com as senhas definidas em dev-users.ts, a cada inicialização.
 * - Caso contrário: cria o primeiro administrador (ADMIN_EMAIL / ADMIN_PASSWORD)
 *   quando o banco ainda não tem nenhum usuário.
 */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly users: UsersService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.config.get('SEED_DEV_USERS', { infer: true })) {
      await this.seedDevUsers();
    } else {
      await this.seedFirstAdmin();
    }
  }

  private async seedDevUsers(): Promise<void> {
    const results = await Promise.allSettled(
      DEV_USERS.map((user) => this.users.ensureSeedUser(user)),
    );
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        const reason =
          result.reason instanceof Error
            ? result.reason.message
            : result.reason;
        this.logger.error(
          `Não foi possível preparar a conta "${DEV_USERS[index].username}": ${String(reason)}`,
        );
      }
    });
    this.logger.warn(
      `Contas de desenvolvimento ativas (SEED_DEV_USERS=true): ${DEV_USERS.map((user) => user.username).join(', ')}. ` +
        'Senhas fracas: nunca use em produção.',
    );
    if (this.config.get('LAN_HOST', { infer: true })) {
      this.logger.warn(
        'Com LAN_HOST, quem estiver na rede local também entra com elas, inclusive como administrador. ' +
          'Para fechar, use SEED_DEV_USERS=false e troque as senhas em Administração > Usuários.',
      );
    }
  }

  private async seedFirstAdmin(): Promise<void> {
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
