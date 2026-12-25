import { screen } from '@testing-library/react'
import { Route, Routes, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { AuthState } from './context'
import { RequireAuth } from './RequireAuth'
import { fakeUser, renderWithAuth } from '../test/auth'

/** Tela de login falsa que mostra de onde a pessoa veio. */
function LoginProbe() {
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from
  return <p>Login (voltar para {from})</p>
}

function renderProtected(state: AuthState) {
  renderWithAuth(
    <Routes>
      <Route path="/login" element={<LoginProbe />} />
      <Route
        path="/admin/sistemas"
        element={
          <RequireAuth>
            <p>Conteúdo protegido</p>
          </RequireAuth>
        }
      />
    </Routes>,
    { state, path: '/admin/sistemas' },
  )
}

describe('RequireAuth', () => {
  it('mostra o conteúdo para quem está logado', () => {
    renderProtected({ status: 'authenticated', user: fakeUser() })
    expect(screen.getByText('Conteúdo protegido')).toBeInTheDocument()
  })

  it('leva quem não entrou ao login, lembrando a página pedida', () => {
    renderProtected({ status: 'anonymous' })
    expect(screen.getByText('Login (voltar para /admin/sistemas)')).toBeInTheDocument()
    expect(screen.queryByText('Conteúdo protegido')).not.toBeInTheDocument()
  })

  it('avisa que está verificando a sessão', () => {
    renderProtected({ status: 'loading' })
    expect(screen.getByRole('status')).toHaveTextContent('Verificando sua sessão')
  })
})
