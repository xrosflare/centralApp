import { StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { z } from 'zod';
import type { Env } from './config/env.js';
import { OidcProviderService } from './oidc/oidc-provider.service.js';

// Mensagens de validação em português.
z.config(z.locales.pt());

/** Configuração HTTP compartilhada entre main.ts e os testes e2e. */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  if (config.get('TRUST_PROXY', { infer: true })) {
    // Atrás de um proxy reverso (nginx, load balancer): IP real do cliente para o rate limit.
    app.set('trust proxy', 1);
  }

  // Login único: vem antes do helmet e dos leitores de corpo do Nest, porque o
  // oidc-provider cuida dos próprios cabeçalhos e lê o corpo sozinho.
  const oidc = app.get(OidcProviderService);
  app.use(oidc.handle.bind(oidc));

  const trustedOrigins = config.get('CORS_ORIGINS', { infer: true });

  // Recusa POST, PUT, PATCH e DELETE vindos de páginas de outra origem
  // (CSRF): o cookie de sessão iria junto. Mesma lista do session.trustedOrigins.
  app.enableCsrfProtection({ trustedOrigins });
  app.use(helmet());
  app.setGlobalPrefix('api');
  app.enableCors({
    origin: trustedOrigins,
    // O frontend em outra origem (VITE_API_URL) precisa mandar o cookie.
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type'],
    maxAge: 600,
  });
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableShutdownHooks();
}
