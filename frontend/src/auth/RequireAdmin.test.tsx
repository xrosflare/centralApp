import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { AuthState } from './context'
import { RequireAdmin } from './RequireAdmin'
import { fakeUser, renderWithAuth } from '../test/auth'

function renderAdminRoute(state: AuthState) {
  renderWithAuth(
    <Routes>
      <Route path="/" element={<p>Tela inicial</p>} />
      <Route
        path="/admin"
        element={
          <RequireAdmin>
            <p>Painel de administração</p>
          </RequireAdmin>
        }
      />
    </Routes>,
    { state, path: '/admin' },
  )
}

describe('RequireAdmin', () => {
  it('deixa o administrador entrar', () => {
    renderAdminRoute({ status: 'authenticated', user: fakeUser({ role: 'admin' }) })
    expect(screen.getByText('Painel de administração')).toBeInTheDocument()
  })

  it('manda o usuário comum para a tela inicial', () => {
    renderAdminRoute({ status: 'authenticated', user: fakeUser({ role: 'user' }) })
    expect(screen.getByText('Tela inicial')).toBeInTheDocument()
    expect(screen.queryByText('Painel de administração')).not.toBeInTheDocument()
  })

  it('não mostra nada enquanto a sessão não confirma', () => {
    renderAdminRoute({ status: 'loading' })
    expect(screen.queryByText('Painel de administração')).not.toBeInTheDocument()
    expect(screen.queryByText('Tela inicial')).not.toBeInTheDocument()
  })
})
