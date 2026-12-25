import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { systemsApi } from '../api/client'
import { fakeUser, renderWithAuth } from '../test/auth'
import { AppShell } from './AppShell'

const authenticated = { status: 'authenticated', user: fakeUser() } as const

describe('AppShell', () => {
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
