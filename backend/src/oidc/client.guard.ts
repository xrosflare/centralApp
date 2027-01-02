import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import { SystemsService } from '../systems/systems.service.js';

/**
 * Só um app integrado passa, com o `client_id` e o segredo no cabeçalho `Basic`,
 * como no `/oidc/token`. Para rotas que um app chama sem ninguém logado.
 */
@Injectable()
export class ClientGuard implements CanActivate {
  constructor(private readonly systems: SystemsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { authorization } = context
      .switchToHttp()
      .getRequest<Request>().headers;
    const credentials = readBasic(authorization);
    if (credentials && (await this.systems.isClient(...credentials))) {
      return true;
    }
    throw new UnauthorizedException('Credenciais do app inválidas');
  }
}

/** `client_id` e segredo do cabeçalho, cada um codificado como numa URL (RFC 6749). */
export function readBasic(
  header: string | undefined,
): [id: string, secret: string] | null {
  const encoded = /^Basic ([A-Za-z0-9+/=]+)$/i.exec(header ?? '')?.[1];
  if (!encoded) return null;
  const text = Buffer.from(encoded, 'base64').toString();
  const colon = text.indexOf(':');
  if (colon < 1) return null;
  try {
    return [
      decodeURIComponent(text.slice(0, colon)),
      decodeURIComponent(text.slice(colon + 1)),
    ];
  } catch {
    return null;
  }
}
