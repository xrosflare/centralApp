import { describe, expect, it } from 'vitest'
import { envSnippet, suggestedAddresses, toLines } from './integration'

describe('suggestedAddresses', () => {
  it('monta os três endereços do contrato na raiz do sistema', () => {
    expect(suggestedAddresses('http://localhost:8090/painel?x=1')).toEqual({
      redirectUris: ['http://localhost:8090/api/auth/oidc/central/callback'],
      postLogoutRedirectUris: ['http://localhost:8090/saiu'],
      backchannelLogoutUri: 'http://localhost:8090/api/auth/backchannel-logout',
    })
  })
})

describe('toLines', () => {
  it('separa por linha, tirando espaços e linhas vazias', () => {
    expect(toLines(' https://a.exemplo/x \r\n\n https://b.exemplo/y\n')).toEqual([
      'https://a.exemplo/x',
      'https://b.exemplo/y',
    ])
  })

  it('texto vazio é lista vazia', () => {
    expect(toLines('  \n ')).toEqual([])
  })
})

describe('envSnippet', () => {
  it('uma variável por linha, com os nomes que a aplicação espera', () => {
    expect(envSnippet({ issuer: 'http://localhost:8080', clientId: 'habitos-1a2b', clientSecret: 's3gr3d0' })).toBe(
      'CENTRAL_ISSUER=http://localhost:8080\nCENTRAL_CLIENT_ID=habitos-1a2b\nCENTRAL_CLIENT_SECRET=s3gr3d0',
    )
  })
})
