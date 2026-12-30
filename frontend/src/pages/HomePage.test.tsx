import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { System, User } from '../api/types'
import { json, stubApi } from '../test/api'
import { fakeUser, renderWithAuth } from '../test/auth'
import { HomePage } from './HomePage'

const app = (name: string, changes: Partial<System> = {}): System => ({
  id: name,
  name,
  description: null,
  url: 'https://app.exemplo.com',
  iconUrl: null,
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...changes,
})

function open(apps: System[], user: Partial<User> = {}) {
  stubApi({ 'GET /api/systems/mine': () => json(200, apps) })
  return renderWithAuth(<HomePage />, { state: { status: 'authenticated', user: fakeUser(user) } })
}

describe('Tela inicial', () => {
  it.each([
    [['Hábitos'], '1 app disponível para você.'],
    [['Hábitos', 'Minha Coleção'], '2 apps disponíveis para você.'],
  ])('com %j, diz "%s"', async (names, summary) => {
    open(names.map((name) => app(name)))

    expect(await screen.findByText(summary)).toBeVisible()
    expect(within(screen.getByRole('list')).getAllByRole('link')).toHaveLength(names.length)
    expect(document.title).toBe('Central dos Seus Apps')
  })

  it('cada app abre em outra aba, com o nome e o texto dele', async () => {
    open([app('Minha Coleção', { description: 'Os filmes que você viu.', url: 'https://filmes.exemplo.com' })])

    const link = await screen.findByRole('link', { name: /^Minha Coleção/ })
    expect(link).toHaveAttribute('href', 'https://filmes.exemplo.com')
    expect(link).toHaveAttribute('target', '_blank')
    expect(within(link).getByText('Os filmes que você viu.')).toBeVisible()
  })

  it('sem nenhum app, a pessoa espera o administrador, e ele vai cadastrar', async () => {
    const { unmount } = open([])
    expect(await screen.findByRole('heading', { name: 'Nenhum app liberado para você' })).toBeVisible()
    unmount()

    open([], { role: 'admin' })
    expect(await screen.findByRole('link', { name: 'Cadastrar app' })).toHaveAttribute('href', '/admin/apps')
  })

  it('a lista falhou: explica e tenta de novo', async () => {
    let working = false
    stubApi({
      'GET /api/systems/mine': () => (working ? json(200, [app('Hábitos')]) : json(500, { message: 'Erro interno' })),
    })
    renderWithAuth(<HomePage />, { state: { status: 'authenticated', user: fakeUser() } })
    expect(await screen.findByRole('heading', { name: 'Os apps não carregaram' })).toBeVisible()

    working = true
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByText('1 app disponível para você.')).toBeVisible()
  })

  it('com muitos apps, a busca aparece e ignora acentos', async () => {
    open(['Hábitos', 'Agenda', 'Estoque', 'Financeiro', 'Projetos', 'Notas', 'Receitas'].map((name) => app(name)))

    const search = await screen.findByRole('searchbox', { name: 'Buscar app' })
    await userEvent.type(search, 'habitos')
    expect(within(screen.getByRole('list')).getAllByRole('link')).toHaveLength(1)

    await userEvent.type(search, 'x')
    expect(screen.getByRole('status')).toHaveTextContent('Nenhum app encontrado para “habitosx”.')
  })
})
