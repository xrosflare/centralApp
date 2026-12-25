import { Policy } from '@nestjs/authorization';
import type { User } from '../users/user.entity.js';

/**
 * Regras de administração da Central. O papel é lido do usuário carregado do
 * banco a cada requisição (nunca do token), então uma mudança vale na hora.
 */
@Policy()
export class AdminPolicy {
  /** Gerenciar usuários e sistemas. */
  manage(user: User | null): boolean {
    return user?.role === 'admin';
  }
}
