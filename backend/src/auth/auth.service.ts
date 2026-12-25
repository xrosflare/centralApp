import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { toUserResponse, type UserResponse } from '../users/user.response.js';
import { UsersService } from '../users/users.service.js';

export const INVALID_CREDENTIALS = 'Usuário ou senha inválidos';

export interface LoginResponse {
  accessToken: string;
  tokenType: 'Bearer';
  /** Validade do token, em segundos. */
  expiresIn: number;
  user: UserResponse;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async login(login: string, password: string): Promise<LoginResponse> {
    const found = await this.users.findCredentialsByLogin(login);

    // Sempre verifica um hash (um hash "fictício" quando o login não existe),
    // para que o tempo de resposta não revele quais logins estão cadastrados.
    const valid = await this.passwordHasher.verify(
      password,
      found?.passwordHash,
    );

    // Login inexistente, senha errada e usuário inativo recebem a mesma resposta.
    if (!valid || !found || !found.user.isActive) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      await this.users.updatePasswordHash(
        found.user.id,
        await this.passwordHasher.hash(password),
      );
    }

    const { accessToken, expiresIn } = await this.tokens.issue(found.user.id, {
      method: 'password',
    });
    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn,
      user: toUserResponse(found.user),
    };
  }
}
