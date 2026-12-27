import type { IntegrationInput, SystemCredentials } from '../../api/types'

/** Rotas do contrato (INTEGRACAO.md) que toda aplicação integrada responde. */
const LOGIN_RETURN = '/api/auth/oidc/central/callback'
const LOGOUT_RETURN = '/saiu'
const LOGOUT_NOTICE = '/api/auth/backchannel-logout'

/** Endereços que um sistema no modelo padrão usa, a partir do endereço dele. */
export function suggestedAddresses(systemUrl: string): IntegrationInput {
  const { origin } = new URL(systemUrl)
  return {
    redirectUris: [origin + LOGIN_RETURN],
    postLogoutRedirectUris: [origin + LOGOUT_RETURN],
    backchannelLogoutUri: origin + LOGOUT_NOTICE,
  }
}

/** Uma lista digitada, um item por linha: sem linhas vazias nem espaços sobrando. */
export function toLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

/** O trecho que vai para o `.env` da aplicação. */
export function envSnippet({ issuer, clientId, clientSecret }: SystemCredentials): string {
  return [
    `CENTRAL_ISSUER=${issuer}`,
    `CENTRAL_CLIENT_ID=${clientId}`,
    `CENTRAL_CLIENT_SECRET=${clientSecret}`,
  ].join('\n')
}
