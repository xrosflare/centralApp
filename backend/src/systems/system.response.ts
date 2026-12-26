import type { System } from './system.entity.js';

export interface SystemResponse {
  id: string;
  name: string;
  description: string | null;
  url: string;
  iconUrl: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** Dados do login único de um sistema integrado. O segredo nunca aparece aqui. */
export interface IntegrationResponse {
  clientId: string;
  redirectUris: string[];
  postLogoutRedirectUris: string[];
  backchannelLogoutUri: string;
}

/** Sistema como a administração vê. */
export interface AdminSystemResponse extends SystemResponse {
  /** `null` num sistema do tipo link. */
  integration: IntegrationResponse | null;
}

/** O que a aplicação precisa pôr no próprio `.env`. Mostrado uma vez. */
export interface ClientCredentials {
  issuer: string;
  clientId: string;
  clientSecret: string;
}

export interface IntegrationResult {
  system: AdminSystemResponse;
  /** Só quando um segredo novo foi gerado. */
  credentials: ClientCredentials | null;
}

export function toAdminSystemResponse(system: System): AdminSystemResponse {
  return {
    ...toSystemResponse(system),
    integration: system.clientId
      ? {
          clientId: system.clientId,
          redirectUris: system.redirectUris,
          postLogoutRedirectUris: system.postLogoutRedirectUris,
          backchannelLogoutUri: system.backchannelLogoutUri ?? '',
        }
      : null,
  };
}

export function toSystemResponse(system: System): SystemResponse {
  return {
    id: system.id,
    name: system.name,
    description: system.description,
    url: system.url,
    iconUrl: system.iconUrl,
    isActive: system.isActive,
    createdAt: system.createdAt,
    updatedAt: system.updatedAt,
  };
}
