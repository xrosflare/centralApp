import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessModule } from './access/access.module.js';
import { AuthModule } from './auth/auth.module.js';
import './auth/authentication.types.js';
import { SESSION_COOKIE } from './auth/session-auth.provider.js';
import { validateEnv, type Env } from './config/env.js';
import { buildDataSourceOptions } from './database/database.options.js';
import { HealthController } from './health/health.controller.js';
import { OidcModule } from './oidc/oidc.module.js';
import { RateLimitModule } from './security/rate-limit.module.js';
import { SystemsModule } from './systems/systems.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),

    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        ...buildDataSourceOptions({
          DB_HOST: config.get('DB_HOST', { infer: true }),
          DB_PORT: config.get('DB_PORT', { infer: true }),
          DB_USER: config.get('DB_USER', { infer: true }),
          DB_PASSWORD: config.get('DB_PASSWORD', { infer: true }),
          DB_NAME: config.get('DB_NAME', { infer: true }),
          DB_SSL: config.get('DB_SSL', { infer: true }),
        }),
        // Aplica as migrations pendentes ao iniciar.
        migrationsRun: true,
      }),
    }),

    // A ordem importa: autenticação → autorização → rate limit (guards globais).
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        // Sessão no servidor, em cookie HttpOnly: sair encerra na hora, e ela
        // também acaba depois de SESSION_IDLE_TTL sem uso ou de
        // SESSION_ABSOLUTE_TTL desde o login. As sessões ficam no PostgreSQL
        // (TypeOrmSessionStore).
        session: {
          cookieName: SESSION_COOKIE,
          idleTtl: config.get('SESSION_IDLE_TTL', { infer: true }),
          absoluteTtl: config.get('SESSION_ABSOLUTE_TTL', { infer: true }),
          // Páginas de outra origem que podem usar o cookie (as mesmas do CORS).
          trustedOrigins: config.get('CORS_ORIGINS', { infer: true }),
        },
      }),
    }),
    AuthorizationModule.forRoot(),
    RateLimitModule,

    AccessModule,
    UsersModule,
    SystemsModule,
    AuthModule,
    OidcModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
