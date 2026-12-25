import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { systemsApi } from '../api/client'
import { json, stubApi } from '../test/api'
import { fakeUser } from '../test/auth'
import { ToastProvider } from '../toast/ToastProvider'
import { AuthProvider, LEGACY_TOKEN_KEY } from './AuthProvider'
import { useAuth } from './context'

/** Mostra o estado da sessão e oferece as ações que o teste usa. */
function Probe() {
  const { state, logout } = useAuth()
  return (
    <>
      <p>{state.status === 'authenticated' ? `Sessão de ${state.user.name}` : `Estado: ${state.status}`}</p>
      <button type="button" onClick={() => void logout()}>
        Sair
      </button>
      <button
        type="button"
        onClick={() => {
          // Duas chamadas ao mesmo tempo, como uma tela que carrega várias listas.
          void systemsApi.mine().catch(() => {})
          void systemsApi.list().catch(() => {})
        }}
      >
        Carregar
      </button>
    </>
  )
}

function renderProvider() {
  render(
    <ToastProvider>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </ToastProvider>,
  )
}

const notices = () => screen.queryByRole('region', { name: 'Notificações' })

describe('AuthProvider', () => {
  it('ao abrir, entra com a sessão do cookie e apaga o token do login antigo', async () => {
    localStorage.setItem(LEGACY_TOKEN_KEY, 'jwt-antigo')
    stubApi({ 'GET /api/auth/me': () => json(200, fakeUser()) })

    renderProvider()

    expect(await screen.findByText('Sessão de Pessoa de Teste')).toBeInTheDocument()
    expect(localStorage.getItem(LEGACY_TOKEN_KEY)).toBeNull()
  })

  it('sem sessão válida, fica sem login e sem aviso', async () => {
    stubApi({ 'GET /api/auth/me': () => json(401, { message: 'Unauthorized' }) })

    renderProvider()

    expect(await screen.findByText('Estado: anonymous')).toBeInTheDocument()
    expect(notices()).not.toBeInTheDocument()
  })

  it('sair encerra a sessão na API e confirma com um aviso', async () => {
    const fetchMock = stubApi({
      'GET /api/auth/me': () => json(200, fakeUser()),
      'POST /api/auth/logout': () => new Response(null, { status: 204 }),
    })
    const user = userEvent.setup()
    renderProvider()
    await screen.findByText('Sessão de Pessoa de Teste')

    await user.click(screen.getByRole('button', { name: 'Sair' }))

    expect(await screen.findByText('Estado: anonymous')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/logout', expect.objectContaining({ method: 'POST' }))
    expect(within(notices()!).getByText('Você saiu da Central.')).toBeVisible()
  })

  it('se a API não encerrar a sessão, continua logado e explica por quê', async () => {
    stubApi({
      'GET /api/auth/me': () => json(200, fakeUser()),
      'POST /api/auth/logout': () => {
        throw new TypeError('Failed to fetch')
      },
    })
    const user = userEvent.setup()
    renderProvider()
    await screen.findByText('Sessão de Pessoa de Teste')

    await user.click(screen.getByRole('button', { name: 'Sair' }))

    expect(await screen.findByText('Não foi possível sair.', { selector: 'li p' })).toBeVisible()
    expect(within(notices()!).getByText(/Não foi possível conectar ao servidor/)).toBeVisible()
    expect(screen.getByText('Sessão de Pessoa de Teste')).toBeInTheDocument()
  })

  it('sessão encerrada no servidor leva ao login com um aviso só, mesmo com várias chamadas', async () => {
    stubApi({
      'GET /api/auth/me': () => json(200, fakeUser()),
      'GET /api/systems/mine': () => json(401, { message: 'Unauthorized' }),
      'GET /api/systems': () => json(401, { message: 'Unauthorized' }),
    })
    const user = userEvent.setup()
    renderProvider()
    await screen.findByText('Sessão de Pessoa de Teste')

    await user.click(screen.getByRole('button', { name: 'Carregar' }))

    expect(await screen.findByText('Estado: anonymous')).toBeInTheDocument()
    const region = notices()!
    expect(within(region).getByText('Sua sessão terminou. Entre novamente.')).toBeVisible()
    expect(within(region).getAllByRole('listitem')).toHaveLength(1)
  })
})
