import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Throttle } from '@nestjs/throttler';
import { User } from '../users/user.entity.js';
import { toUserResponse, type UserResponse } from '../users/user.response.js';
import { loginSchema, type LoginDto } from './auth.schemas.js';
import { AuthService, type LoginResponse } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Login com usuário ou e-mail e senha. Limitado a 5 tentativas por minuto por IP. */
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  login(@Body({ schema: loginSchema }) body: LoginDto): Promise<LoginResponse> {
    return this.auth.login(body.login, body.password);
  }

  /** Dados do usuário autenticado. */
  @Can.Anyone()
  @Get('me')
  me(@CurrentUser() user: User): UserResponse {
    return toUserResponse(user);
  }
}
