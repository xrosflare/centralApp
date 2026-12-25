import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Throttle } from '@nestjs/throttler';
import { User } from '../users/user.entity.js';
import { toUserResponse, type UserResponse } from '../users/user.response.js';
import {
  loginSchema,
  signupSchema,
  type LoginDto,
  type SignupDto,
} from './auth.schemas.js';
import {
  AuthService,
  type AuthOptions,
  type LoginResponse,
} from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Opções da tela de login (por exemplo, se o cadastro está aberto). */
  @Public()
  @Get('options')
  options(): AuthOptions {
    return this.auth.options();
  }

  /**
   * Login com usuário ou e-mail e senha: abre a sessão no cookie
   * `__Host-central_sid`. Limitado a 5 tentativas por minuto por IP.
   */
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  login(@Body({ schema: loginSchema }) body: LoginDto): Promise<LoginResponse> {
    return this.auth.login(body.login, body.password);
  }

  /**
   * Cadastro público (só com SIGNUP_ENABLED=true): cria um usuário comum e já
   * abre a sessão. Limitado a 10 tentativas por hora por IP.
   */
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60 * 60_000 } })
  @Post('signup')
  signup(
    @Body({ schema: signupSchema }) body: SignupDto,
  ): Promise<LoginResponse> {
    return this.auth.signup(body);
  }

  /**
   * Encerra a sessão deste navegador. Pública para que sair com a sessão já
   * vencida também responda 204 (e apague o cookie que sobrou).
   */
  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(): Promise<void> {
    return this.auth.logout();
  }

  /** Dados do usuário autenticado. */
  @Can.Anyone()
  @Get('me')
  me(@CurrentUser() user: User): UserResponse {
    return toUserResponse(user);
  }
}
