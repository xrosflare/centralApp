import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { AdminUser } from '../../api/types'
import { json, stubApi } from '../../test/api'
import { fakeUser, renderWithAuth } from '../../test/auth'
import { UsersAdminPage } from './UsersAdminPage'

const admin: AdminUser = { ...fakeUser({ id: 'admin-1', name: 'Admin de Teste', role: 'admin' }), systems: [] }
const ana: AdminUser = {
  ...fakeUser({ id: 'ana-1', name: 'Ana Souza', username: 'ana', email: 'ana@exemplo.com' }),
  systems: [],
}

function renderPage() {
  renderWithAuth(<UsersAdminPage />, { state: { status: 'authenticated', user: admin } })
}

const notices = () => screen.getByRole('region', { name: 'Notificações' })

describe('UsersAdminPage', () => {
  it('criar um usuário confirma com um aviso', async () => {
    stubApi({
      'GET /api/users': () => json(200, [admin]),
      'GET /api/systems': () => json(200, []),
      'POST /api/users': () => json(201, ana),
    })
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Novo usuário' }))
    const dialog = screen.getByRole('dialog', { name: 'Novo usuário' })
    await user.type(within(dialog).getByLabelText('Nome'), 'Ana Souza')
    await user.type(within(dialog).getByLabelText('E-mail'), 'ana@exemplo.com')
    await user.type(within(dialog).getByLabelText('Senha', { selector: 'input' }), 'senhaForte123')
    await user.click(within(dialog).getByRole('button', { name: 'Criar usuário' }))

    expect(await within(notices()).findByText('Usuário “Ana Souza” criado.')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Editar Ana Souza' })).toBeInTheDocument()
  })

  it('excluir um usuário confirma com um aviso', async () => {
    stubApi({
      'GET /api/users': () => json(200, [admin, ana]),
      'GET /api/systems': () => json(200, []),
      'DELETE /api/users/ana-1': () => new Response(null, { status: 204 }),
    })
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Editar Ana Souza' }))
    const dialog = screen.getByRole('dialog', { name: 'Editar Ana Souza' })
    await user.click(within(dialog).getByRole('button', { name: 'Excluir usuário' }))
    await user.click(within(dialog).getByRole('button', { name: 'Excluir usuário' }))

    expect(await within(notices()).findByText('Usuário “Ana Souza” excluído.')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Editar Ana Souza' })).not.toBeInTheDocument()
  })
})
