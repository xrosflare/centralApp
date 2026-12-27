import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AdminSystem, Integration } from '../../api/types'
import { json, stubApi } from '../../test/api'
import { fakeUser, renderWithAuth } from '../../test/auth'
import { SystemsAdminPage } from './SystemsAdminPage'

const habits: AdminSystem = {
  id: 'habits-1',
  name: 'Hábitos',
  url: 'http://localhost:8090',
  description: null,
  iconUrl: null,
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  integration: null,
}

const addresses = {
  redirectUris: ['http://localhost:8090/api/auth/oidc/central/callback'],
  postLogoutRedirectUris: ['http://localhost:8090/saiu'],
  backchannelLogoutUri: 'http://localhost:8090/api/auth/backchannel-logout',
}
const integration: Integration = { clientId: 'habitos-1a2b', ...addresses }
const connected: AdminSystem = { ...habits, integration }
const credentials = { issuer: 'http://localhost:8080', clientId: 'habitos-1a2b', clientSecret: 'segredo-novo' }
const SNIPPET =
  'CENTRAL_ISSUER=http://localhost:8080\nCENTRAL_CLIENT_ID=habitos-1a2b\nCENTRAL_CLIENT_SECRET=segredo-novo'

/** Abre a administração, edita o sistema e chega ao diálogo do login único. */
async function openIntegration(system: AdminSystem, routes: Parameters<typeof stubApi>[0] = {}) {
  const api = stubApi({
    'GET /api/users': () => json(200, []),
    'GET /api/systems': () => json(200, [system]),
    ...routes,
  })
  const user = userEvent.setup()
  renderWithAuth(<SystemsAdminPage />, {
    state: { status: 'authenticated', user: fakeUser({ role: 'admin' }) },
  })
  await user.click(await screen.findByRole('button', { name: 'Editar Hábitos' }))
  await user.click(
    screen.getByRole('button', { name: system.integration ? 'Configurar login único' : 'Ligar login único' }),
  )
  const dialog = await screen.findByRole('dialog', { name: 'Login único: Hábitos' })
  return { api, user, dialog: within(dialog) }
}

const notices = () => within(screen.getByRole('region', { name: 'Notificações' }))

const lastBody = (api: Awaited<ReturnType<typeof openIntegration>>['api']): unknown =>
  JSON.parse(String(api.mock.lastCall?.[1]?.body))

afterEach(() => vi.restoreAllMocks())

describe('Login único na administração', () => {
  it('ligar já sugere os endereços do sistema e mostra as credenciais uma vez', async () => {
    const { api, user, dialog } = await openIntegration(habits, {
      'PUT /api/systems/habits-1/integration': () => json(200, { system: connected, credentials }),
    })
    expect(dialog.getByText('Desligado')).toBeVisible()
    expect(dialog.getByLabelText('Retorno do login')).toHaveValue(addresses.redirectUris[0])
    expect(dialog.getByLabelText('Retorno da saída')).toHaveValue(addresses.postLogoutRedirectUris[0])
    expect(dialog.getByLabelText('Aviso de saída')).toHaveValue(addresses.backchannelLogoutUri)

    await user.click(dialog.getByRole('button', { name: 'Ligar login único' }))

    expect(await dialog.findByRole('group', { name: 'Cole no arquivo .env do sistema' })).toHaveTextContent(
      SNIPPET,
      { normalizeWhitespace: false },
    )
    expect(dialog.getByRole('status')).toHaveTextContent('O segredo só aparece agora')
    expect(lastBody(api)).toEqual(addresses)
    expect(notices().getByText('Login único ligado em “Hábitos”.')).toBeVisible()

    await user.click(dialog.getByRole('button', { name: 'Já copiei, fechar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    // A lista já reflete a mudança, sem recarregar.
    expect(screen.getByRole('cell', { name: 'Central' })).toBeVisible()
  })

  it('copiar põe o trecho na área de transferência e confirma', async () => {
    const { user, dialog } = await openIntegration(habits, {
      'PUT /api/systems/habits-1/integration': () => json(200, { system: connected, credentials }),
    })
    await user.click(dialog.getByRole('button', { name: 'Ligar login único' }))
    await user.click(await dialog.findByRole('button', { name: 'Copiar' }))

    expect(await navigator.clipboard.readText()).toBe(SNIPPET)
    expect(await notices().findByText('Credenciais copiadas.')).toBeVisible()
  })

  it('se o navegador não deixar copiar, avisa em vermelho e o texto continua na tela', async () => {
    const { user, dialog } = await openIntegration(habits, {
      'PUT /api/systems/habits-1/integration': () => json(200, { system: connected, credentials }),
    })
    await user.click(dialog.getByRole('button', { name: 'Ligar login único' }))
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('negado'))
    await user.click(await dialog.findByRole('button', { name: 'Copiar' }))

    const item = (await notices().findByText('Não foi possível copiar.')).closest('li')
    expect(item).toHaveAttribute('data-kind', 'error')
    expect(dialog.getByRole('group', { name: 'Cole no arquivo .env do sistema' })).toBeVisible()
  })

  it('endereço recusado: o motivo aparece no diálogo e num aviso vermelho', async () => {
    const { user, dialog } = await openIntegration(habits, {
      'PUT /api/systems/habits-1/integration': () =>
        json(400, { message: ['redirectUris.0: Use https:// (http:// só é aceito em localhost)'] }),
    })
    const field = dialog.getByLabelText('Retorno do login')
    await user.clear(field)
    await user.type(field, 'http://habitos.exemplo.com/volta')
    await user.click(dialog.getByRole('button', { name: 'Ligar login único' }))

    expect(await dialog.findByRole('alert')).toHaveTextContent(/^Use https:\/\//)
    expect(notices().getByRole('listitem')).toHaveAttribute('data-kind', 'error')
    expect(dialog.getByRole('button', { name: 'Ligar login único' })).toBeEnabled()
  })

  it('já ligado: salva mais de um endereço e fecha, sem mostrar segredo', async () => {
    const { api, user, dialog } = await openIntegration(connected, {
      'PUT /api/systems/habits-1/integration': () => json(200, { system: connected, credentials: null }),
    })
    expect(dialog.getByText('Ligado')).toBeVisible()
    expect(dialog.getByText('habitos-1a2b')).toBeVisible()

    await user.type(
      dialog.getByLabelText('Retorno do login'),
      '{Enter}http://localhost:5183/api/auth/oidc/central/callback',
    )
    await user.click(dialog.getByRole('button', { name: 'Salvar endereços' }))

    expect(await notices().findByText('Endereços de “Hábitos” salvos.')).toBeVisible()
    expect(lastBody(api)).toEqual({
      ...addresses,
      redirectUris: [...addresses.redirectUris, 'http://localhost:5183/api/auth/oidc/central/callback'],
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('gerar novo segredo pede confirmação e só então mostra o novo', async () => {
    const { api, user, dialog } = await openIntegration(connected, {
      'POST /api/systems/habits-1/integration/secret': () => json(201, { system: connected, credentials }),
    })
    const before = api.mock.calls.length
    await user.click(dialog.getByRole('button', { name: 'Gerar novo segredo' }))
    expect(dialog.getByRole('alert')).toHaveTextContent('O segredo atual deixa de valer na hora')
    expect(api.mock.calls).toHaveLength(before)

    await user.click(dialog.getByRole('button', { name: 'Gerar novo segredo' }))
    expect(await dialog.findByText(/CENTRAL_CLIENT_SECRET=segredo-novo/)).toBeVisible()
  })

  it('desligar pede confirmação, e voltar não muda nada', async () => {
    const { api, user, dialog } = await openIntegration(connected, {
      'DELETE /api/systems/habits-1/integration': () => json(200, habits),
    })
    const before = api.mock.calls.length
    await user.click(dialog.getByRole('button', { name: 'Desligar login único' }))
    await user.click(dialog.getByRole('button', { name: 'Voltar' }))
    expect(api.mock.calls).toHaveLength(before)

    await user.click(dialog.getByRole('button', { name: 'Desligar login único' }))
    await user.click(dialog.getByRole('button', { name: 'Desligar login único' }))
    expect(await notices().findByText('Login único desligado em “Hábitos”.')).toBeVisible()
    expect(screen.getByRole('cell', { name: 'Próprio' })).toBeVisible()
  })

  it('com alterações por salvar, o login único espera', async () => {
    stubApi({
      'GET /api/users': () => json(200, []),
      'GET /api/systems': () => json(200, [habits]),
    })
    const user = userEvent.setup()
    renderWithAuth(<SystemsAdminPage />, {
      state: { status: 'authenticated', user: fakeUser({ role: 'admin' }) },
    })
    await user.click(await screen.findByRole('button', { name: 'Editar Hábitos' }))
    const button = screen.getByRole('button', { name: 'Ligar login único' })
    expect(button).toBeEnabled()

    await user.type(screen.getByLabelText('Nome'), '!')
    expect(button).toBeDisabled()
    expect(button).toHaveAccessibleDescription('Salve as alterações antes de mexer no login único.')
  })
})
