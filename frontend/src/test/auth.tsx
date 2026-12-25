import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import type { User } from '../api/types'
import { AuthContext, type AuthContextValue, type AuthState } from '../auth/context'
import { ToastProvider } from '../toast/ToastProvider'

/** Usuário de teste; troque só o que o teste precisa (`fakeUser({ role: 'admin' })`). */
export function fakeUser(changes: Partial<User> = {}): User {
  return {
    id: '7f1d2c3b-4a5e-4f60-8172-93a4b5c6d7e8',
    name: 'Pessoa de Teste',
    username: 'pessoa',
    email: 'pessoa@exemplo.com',
    role: 'user',
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...changes,
  }
}

/**
 * Renderiza `ui` com uma sessão falsa, um roteador em memória e os avisos
 * (toasts): telas e guardas de rota são testados sem a API. Por padrão login,
 * logout etc. não fazem nada; para conferir uma chamada, passe
 * `auth: { logout: vi.fn() }`.
 */
export function renderWithAuth(
  ui: ReactNode,
  { state, path = '/', auth = {} }: { state: AuthState; path?: string; auth?: Partial<AuthContextValue> },
) {
  const value: AuthContextValue = {
    state,
    login: async () => {},
    signup: async () => {},
    updateUser: () => {},
    logout: async () => true,
    ...auth,
  }
  return render(
    <ToastProvider>
      <AuthContext value={value}>
        <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
      </AuthContext>
    </ToastProvider>,
  )
}
