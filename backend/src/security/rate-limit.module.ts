import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { Env } from '../config/env.js';

/**
 * Limite de requisições por minuto: por usuário quando autenticado, por IP
 * caso contrário. Importado depois do AuthenticationModule (os guards globais
 * rodam na ordem dos módulos), para que `req.user` já esteja preenchido.
 */
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        throttlers: [
          { ttl: 60_000, limit: config.get('THROTTLE_LIMIT', { infer: true }) },
        ],
        getTracker: (req: { user?: { id: string } | null; ip?: string }) =>
          req.user ? `user:${req.user.id}` : `ip:${req.ip}`,
      }),
    }),
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class RateLimitModule {}
