import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { json, stubApi } from '../test/api'
import { renderWithAuth } from '../test/auth'
import { LoginPage } from './LoginPage'

describe('LoginPage', () => {
  it('senha errada: o motivo aparece no formulário e num aviso vermelho, e o botão volta', async () => {
    stubApi({ 'GET /api/auth/options': () => json(200, { signupEnabled: false }) })
    const login = vi.fn(async () => {
      throw new ApiError(401, 'Usuário ou senha inválidos.')
    })
    const user = userEvent.setup()
    renderWithAuth(<LoginPage />, { state: { status: 'anonymous' }, path: '/login', auth: { login } })

    await user.type(screen.getByLabelText('Usuário ou e-mail'), 'ana')
    await user.type(screen.getByLabelText('Senha', { selector: 'input' }), 'senha-errada1')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(login).toHaveBeenCalledWith('ana', 'senha-errada1')
    expect(await screen.findByRole('alert')).toHaveTextContent('Usuário ou senha inválidos.')
    const item = within(screen.getByRole('region', { name: 'Notificações' })).getByRole('listitem')
    expect(item).toHaveAttribute('data-kind', 'error')
    expect(item).toHaveTextContent('Não foi possível entrar.')
    expect(item).toHaveTextContent('Usuário ou senha inválidos.')
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled()
  })

  it('login certo não mostra aviso: a tela inicial já é a resposta', async () => {
    stubApi({ 'GET /api/auth/options': () => json(200, { signupEnabled: false }) })
    const login = vi.fn(async () => {})
    const user = userEvent.setup()
    renderWithAuth(<LoginPage />, { state: { status: 'anonymous' }, path: '/login', auth: { login } })

    await user.type(screen.getByLabelText('Usuário ou e-mail'), 'ana')
    await user.type(screen.getByLabelText('Senha', { selector: 'input' }), 'senhaForte123')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(login).toHaveBeenCalledOnce()
    expect(screen.queryByRole('region', { name: 'Notificações' })).not.toBeInTheDocument()
  })
})
