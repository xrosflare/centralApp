import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import type { Env } from '../config/env.js';
import { toUserResponse, type UserResponse } from '../users/user.response.js';
import { UsersService } from '../users/users.service.js';
import type { SignupDto } from './auth.schemas.js';

export const INVALID_CREDENTIALS = 'Usuário ou senha inválidos';
export const SIGNUP_DISABLED =
  'O cadastro de novos usuários está desativado. Peça uma conta a um administrador.';

export interface LoginResponse {
  accessToken: string;
  tokenType: 'Bearer';
  /** Validade do token, em segundos. */
  expiresIn: number;
  user: UserResponse;
}

/** O que a tela de login precisa saber antes de o usuário entrar. */
export interface AuthOptions {
  signupEnabled: boolean;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  options(): AuthOptions {
    return { signupEnabled: this.signupEnabled() };
  }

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

    return this.startSession(toUserResponse(found.user));
  }

  /**
   * Cadastro público: cria um usuário comum, ativo e sem sistemas, e já o
   * deixa logado. Usuário ou e-mail repetido vira 409 no UsersService (pela
   * constraint do banco, sem consulta prévia que poderia correr em paralelo).
   */
  async signup(dto: SignupDto): Promise<LoginResponse> {
    if (!this.signupEnabled()) throw new ForbiddenException(SIGNUP_DISABLED);

    const user = await this.users.create({
      name: dto.name,
      username: dto.username,
      email: dto.email,
      password: dto.password,
      role: 'user',
      isActive: true,
    });
    return this.startSession(user);
  }

  private signupEnabled(): boolean {
    return this.config.get('SIGNUP_ENABLED', { infer: true });
  }

  private async startSession(user: UserResponse): Promise<LoginResponse> {
    const { accessToken, expiresIn } = await this.tokens.issue(user.id, {
      method: 'password',
    });
    return { accessToken, tokenType: 'Bearer', expiresIn, user };
  }
}
