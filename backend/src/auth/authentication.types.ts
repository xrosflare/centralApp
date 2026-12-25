import type { User } from '../users/user.entity.js';

/**
 * Informa ao @nestjs/authentication o tipo do usuário autenticado
 * (`@CurrentUser()`, `AuthenticationContext`) e que não usamos refresh tokens.
 */
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
    refreshTokens: false;
  }
}
