import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthContextValue, AuthState } from '../auth/context'
import { leaveFor } from '../lib/leave'
import { fakeUser, renderWithAuth } from '../test/auth'
import { NoAccessPage } from './NoAccessPage'

vi.mock('../lib/leave', () => ({ leaveFor: vi.fn() }))

const PENDING = '/api/oidc/interaction/abc123'
const QUERY = `?continuar=${encodeURIComponent(PENDING)}`

/** Mostra onde a pessoa foi parar. */
function Probe({ name }: { name: string }) {
  return (
    <p>
      {name}
      {useLocation().search}
    </p>
  )
}

function renderPage(state: AuthState, { query = QUERY, auth }: { query?: string; auth?: Partial<AuthContextValue> } = {}) {
  renderWithAuth(
    <Routes>
      <Route path="/sem-acesso" element={<NoAccessPage />} />
      <Route path="/login" element={<Probe name="login" />} />
      <Route path="/" element={<Probe name="início" />} />
    </Routes>,
    { state, path: `/sem-acesso${query}`, auth },
  )
}

const signedIn: AuthState = { status: 'authenticated', user: fakeUser({ name: 'Ana Souza' }) }

describe('NoAccessPage', () => {
  beforeEach(() => vi.mocked(leaveFor).mockClear())

  it('diz com que conta a pessoa entrou e a quem pedir o acesso', () => {
    renderPage(signedIn)
    expect(screen.getByRole('heading', { name: 'Este sistema não está liberado para você' })).toBeVisible()
    expect(screen.getByText('Ana Souza')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Ver meus sistemas' })).toHaveAttribute('href', '/')
  })

  it('tentar de novo volta ao login que o sistema pediu', async () => {
    renderPage(signedIn)
    await userEvent.click(screen.getByRole('button', { name: 'Já liberaram, tentar de novo' }))
    expect(leaveFor).toHaveBeenCalledExactlyOnceWith(PENDING)
  })

  it('entrar com outra conta sai da Central e leva ao login, sem perder o pedido', async () => {
    const logout = vi.fn(async () => true)
    renderPage(signedIn, { auth: { logout } })
    await userEvent.click(screen.getByRole('button', { name: 'Entrar com outra conta' }))
    expect(logout).toHaveBeenCalledOnce()
    expect(await screen.findByText(`login${QUERY}`)).toBeVisible()
  })

  it('se a saída falhar, continua na tela e o botão volta', async () => {
    renderPage(signedIn, { auth: { logout: async () => false } })
    await userEvent.click(screen.getByRole('button', { name: 'Entrar com outra conta' }))
    expect(await screen.findByRole('button', { name: 'Entrar com outra conta' })).toBeEnabled()
  })

  it('sem sessão, leva ao login com o mesmo pedido', () => {
    renderPage({ status: 'anonymous' })
    expect(screen.getByText(`login${QUERY}`)).toBeVisible()
  })

  it('sem um pedido válido, volta ao início', () => {
    renderPage(signedIn, { query: '?continuar=https%3A%2F%2Fgolpe.exemplo' })
    expect(screen.getByText('início')).toBeVisible()
    expect(leaveFor).not.toHaveBeenCalled()
  })
})
