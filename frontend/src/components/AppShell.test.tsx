import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { systemsApi } from '../api/client'
import { fakeUser, renderWithAuth } from '../test/auth'
import { AppShell } from './AppShell'
import { HEADER_BOTTOM_VAR } from './useHeaderBottom'

const authenticated = { status: 'authenticated', user: fakeUser() } as const

describe('AppShell', () => {
  it('a marca leva aos apps, e o menu do administrador fala em apps', () => {
    renderWithAuth(<AppShell />, { state: { status: 'authenticated', user: fakeUser({ role: 'admin' }) } })

    expect(screen.getByRole('link', { name: 'Central dos Seus Apps: meus apps' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Meus apps' })).toHaveAttribute('href', '/')
  })

  it('"Sair" mostra que está saindo e não aceita outro clique até a API responder', async () => {
    let finish!: (ok: boolean) => void
    const logout = vi.fn(() => new Promise<boolean>((resolve) => (finish = resolve)))
    const user = userEvent.setup()
    renderWithAuth(<AppShell />, { state: authenticated, auth: { logout } })

    await user.click(screen.getByRole('button', { name: 'Sair' }))

    const button = screen.getByRole('button', { name: 'Saindo…' })
    expect(button).toBeDisabled()
    await user.click(button)
    expect(logout).toHaveBeenCalledOnce()

    // A saída falhou (o aviso de erro vem do AuthProvider): o botão volta.
    await act(async () => finish(false))
    expect(screen.getByRole('button', { name: 'Sair' })).toBeEnabled()
  })

  it('diz aos avisos onde o cabeçalho termina, e esquece ao sair da tela', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1024, 64.4))
    const root = document.documentElement

    const { unmount } = renderWithAuth(<AppShell />, { state: authenticated })
    expect(root.style.getPropertyValue(HEADER_BOTTOM_VAR)).toBe('64px')

    unmount()
    expect(root.style.getPropertyValue(HEADER_BOTTOM_VAR)).toBe('')
  })

  it('acende a linha de atividade enquanto uma chamada à API está em andamento', async () => {
    let answer!: (response: Response) => void
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(() => new Promise((resolve) => (answer = resolve))))
    renderWithAuth(<AppShell />, { state: authenticated })
    expect(screen.queryByTestId('atividade-da-api')).not.toBeInTheDocument()

    let call!: Promise<unknown>
    act(() => {
      call = systemsApi.mine()
    })
    expect(screen.getByTestId('atividade-da-api')).toBeInTheDocument()

    await act(async () => {
      answer(new Response('[]', { status: 200 }))
      await call
    })
    expect(screen.queryByTestId('atividade-da-api')).not.toBeInTheDocument()
  })
})
