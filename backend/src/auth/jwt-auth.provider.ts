import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { z } from 'zod';
import { User } from '../users/user.entity.js';
import { UsersService } from '../users/users.service.js';

const userId = z.uuid();

/**
 * Autentica `Authorization: Bearer <jwt>`. A assinatura, expiração, issuer e
 * audience são verificados pelo pacote; aqui o usuário é recarregado do banco
 * a cada requisição, então desativar/excluir um usuário vale na hora.
 */
@Injectable()
export class JwtAuth extends JwtBearerProvider<User> {
  constructor(
    private readonly users: UsersService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  protected validate({ sub }: JwtClaims): Promise<User | null> | null {
    if (!userId.safeParse(sub).success) return null;
    return this.users.findActiveById(sub!);
  }
}
