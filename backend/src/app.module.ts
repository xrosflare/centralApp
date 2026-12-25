import { Module } from '@nestjs/common';
import { AuthenticationModule, type Duration } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module.js';
import './auth/authentication.types.js';
import { validateEnv, type Env } from './config/env.js';
import { buildDataSourceOptions } from './database/database.options.js';
import { HealthController } from './health/health.controller.js';
import { RateLimitModule } from './security/rate-limit.module.js';
import { SystemsModule } from './systems/systems.module.js';
import { UsersModule } from './users/users.module.js';

/** Identifica os tokens emitidos pela Central (útil quando outros sistemas forem validá-los). */
const TOKEN_ISSUER = 'central-app';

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
        accessToken: {
          key: config.get('JWT_SECRET', { infer: true }),
          ttl: config.get('JWT_TTL', { infer: true }) as Duration,
          issuer: TOKEN_ISSUER,
          audience: TOKEN_ISSUER,
        },
        // API apenas com access token: ao expirar, o usuário faz login de novo.
        refreshToken: false,
      }),
    }),
    AuthorizationModule.forRoot(),
    RateLimitModule,

    UsersModule,
    SystemsModule,
    AuthModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
