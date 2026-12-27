import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { AdminSystem } from '../../api/types'
import { json, stubApi } from '../../test/api'
import { fakeUser, renderWithAuth } from '../../test/auth'
import { SystemsAdminPage } from './SystemsAdminPage'

const agenda: AdminSystem = {
  id: 'agenda-1',
  name: 'Agenda',
  url: 'https://agenda.exemplo.com',
  description: null,
  iconUrl: null,
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  integration: null,
}

describe('SystemsAdminPage', () => {
  it('criar um sistema confirma com um aviso', async () => {
    stubApi({
      'GET /api/users': () => json(200, []),
      'GET /api/systems': () => json(200, []),
      'POST /api/systems': () => json(201, agenda),
    })
    const user = userEvent.setup()
    renderWithAuth(<SystemsAdminPage />, {
      state: { status: 'authenticated', user: fakeUser({ role: 'admin' }) },
    })

    await user.click(await screen.findByRole('button', { name: 'Novo sistema' }))
    const dialog = screen.getByRole('dialog', { name: 'Novo sistema' })
    await user.type(within(dialog).getByLabelText('Nome'), 'Agenda')
    await user.type(within(dialog).getByLabelText('Endereço'), 'https://agenda.exemplo.com')
    await user.click(within(dialog).getByRole('button', { name: 'Criar sistema' }))

    const notices = screen.getByRole('region', { name: 'Notificações' })
    expect(await within(notices).findByText('Sistema “Agenda” criado.')).toBeVisible()
  })
})
