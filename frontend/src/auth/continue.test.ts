import { describe, expect, it } from 'vitest'
import { pendingLogin } from './continue'

const search = (value: string) => `?continuar=${encodeURIComponent(value)}`

describe('pendingLogin', () => {
  it('aceita a parada de um login pedido por um sistema', () => {
    expect(pendingLogin(search('/api/oidc/interaction/aB3_x-9'))).toBe('/api/oidc/interaction/aB3_x-9')
  })

  it('sem o parâmetro, não há login a continuar', () => {
    expect(pendingLogin('')).toBeNull()
    expect(pendingLogin('?outro=1')).toBeNull()
  })

  it.each([
    'https://golpe.exemplo/api/oidc/interaction/abc',
    '//golpe.exemplo/api/oidc/interaction/abc',
    '/api/oidc/interaction/abc?x=1',
    '/api/oidc/interaction/../../auth/logout',
    '/api/oidc/interaction/',
    '/admin',
    'javascript:alert(1)',
  ])('ignora %s', (value) => {
    expect(pendingLogin(search(value))).toBeNull()
  })
})
