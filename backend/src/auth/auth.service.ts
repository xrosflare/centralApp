import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PasswordHasher, SignInService } from '@nestjs/authentication';
import { AccessChanges } from '../access/access-changes.js';
import type { Env } from '../config/env.js';
import { toUserResponse, type UserResponse } from '../users/user.response.js';
import { UsersService } from '../users/users.service.js';
import type { SignupDto } from './auth.schemas.js';

export const INVALID_CREDENTIALS = 'Usuário ou senha inválidos';
export const SIGNUP_DISABLED =
  'O cadastro de novos usuários está desativado. Peça uma conta a um administrador.';

/**
 * Resposta de login e cadastro. A sessão vai no cookie HttpOnly
 * (`Set-Cookie`), nunca no corpo: o JavaScript da página não a enxerga.
 */
export interface LoginResponse {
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
    private readonly signIn: SignInService,
    private readonly config: ConfigService<Env, true>,
    private readonly access: AccessChanges,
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

  /**
   * Encerra a sessão deste navegador (a linha no banco e o cookie) e, com ela,
   * a das aplicações integradas abertas por aqui. Sem sessão (cookie vencido ou
   * ausente) não há o que encerrar, e tudo bem.
   */
  async logout(): Promise<void> {
    await this.signIn.signOut();
    await this.access.changed();
  }

  private signupEnabled(): boolean {
    return this.config.get('SIGNUP_ENABLED', { infer: true });
  }

  /**
   * Cria a sessão e põe o cookie na resposta. O pacote apaga a sessão anterior
   * deste navegador (fixação de sessão) e recusa com 403 um login enviado por
   * página de outra origem (CSRF de login).
   */
  private async startSession(user: UserResponse): Promise<LoginResponse> {
    await this.signIn.signIn(user.id, { method: 'password' });
    return { user };
  }
}
