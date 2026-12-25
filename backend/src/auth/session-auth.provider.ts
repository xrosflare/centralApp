import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from '@nestjs/authentication';
import { z } from 'zod';
import { User } from '../users/user.entity.js';
import { UsersService } from '../users/users.service.js';

const userId = z.uuid();

/**
 * Nome do cookie de sessão. O prefixo `__Host-` obriga `Secure`, `Path=/` e
 * nenhum `Domain`; o nome próprio evita colisão com o cookie de outra
 * aplicação no mesmo `localhost` (veja INTEGRACAO.md).
 */
export const SESSION_COOKIE = '__Host-central_sid';

/**
 * Autentica pelo cookie de sessão (`__Host-central_sid`). O pacote confere o
 * token, a validade absoluta e o tempo sem uso; aqui o usuário é recarregado
 * do banco a cada requisição. Usuário desativado ou excluído devolve `null`,
 * e o pacote encerra a sessão na hora.
 */
@Injectable()
export class SessionAuth extends SessionCookieProvider<User> {
  constructor(
    private readonly users: UsersService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  protected validate(session: SessionRecord): Promise<User | null> | null {
    // Um id fora do formato nunca chega ao banco (a coluna `users.id` é uuid).
    if (!userId.safeParse(session.userId).success) return null;
    return this.users.findActiveById(session.userId);
  }
}
