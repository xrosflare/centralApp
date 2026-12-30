import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import App from './App'
import { json, stubApi } from './test/api'
import { fakeUser } from './test/auth'

afterEach(() => window.history.replaceState(null, '', '/'))

describe('Endereços', () => {
  it.each(['/admin/apps', '/admin/sistemas'])('%s abre a lista de apps da administração', async (path) => {
    stubApi({
      'GET /api/auth/me': () => json(200, fakeUser({ role: 'admin' })),
      'GET /api/users': () => json(200, []),
      'GET /api/systems': () => json(200, []),
    })
    window.history.replaceState(null, '', path)

    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Nenhum app cadastrado' })).toBeVisible()
    expect(window.location.pathname).toBe('/admin/apps')
    expect(document.title).toBe('Apps | Central dos Seus Apps')
  })
})
