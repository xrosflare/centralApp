import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { json, stubApi } from '../test/api'
import { renderWithAuth } from '../test/auth'
import { SignupPage } from './SignupPage'

describe('SignupPage', () => {
  it('conta criada confirma com um aviso', async () => {
    stubApi({ 'GET /api/auth/options': () => json(200, { signupEnabled: true }) })
    const signup = vi.fn(async () => {})
    const user = userEvent.setup()
    renderWithAuth(<SignupPage />, { state: { status: 'anonymous' }, path: '/criar-conta', auth: { signup } })

    await user.type(screen.getByLabelText('Nome'), 'Ana Souza')
    await user.type(screen.getByLabelText('Usuário'), 'ana')
    await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com')
    await user.type(screen.getByLabelText('Senha', { selector: 'input' }), 'senhaForte123')
    const submit = screen.getByRole('button', { name: 'Criar conta' })
    await vi.waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)

    expect(signup).toHaveBeenCalledWith({
      name: 'Ana Souza',
      username: 'ana',
      email: 'ana@exemplo.com',
      password: 'senhaForte123',
    })
    const notices = screen.getByRole('region', { name: 'Notificações' })
    expect(within(notices).getByText('Conta criada.')).toBeVisible()
  })
})
