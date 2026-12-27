import { screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { leaveFor } from '../lib/leave'
import { LoginPage } from '../pages/LoginPage'
import { SignupPage } from '../pages/SignupPage'
import { json, stubApi } from '../test/api'
import { fakeUser, renderWithAuth } from '../test/auth'
import type { AuthState } from './context'

vi.mock('../lib/leave', () => ({ leaveFor: vi.fn() }))

const PENDING = '/api/oidc/interaction/abc123'
const QUERY = `?continuar=${encodeURIComponent(PENDING)}`

const anonymous: AuthState = { status: 'anonymous' }
const signedIn: AuthState = { status: 'authenticated', user: fakeUser() }

const open = (page: ReactNode, path: string, state: AuthState) => renderWithAuth(page, { state, path })

describe('Login pedido por um sistema (?continuar=)', () => {
  beforeEach(() => {
    vi.mocked(leaveFor).mockClear()
    stubApi({ 'GET /api/auth/options': () => json(200, { signupEnabled: true }) })
  })

  it('o login diz que é para abrir o sistema e leva o pedido ao cadastro', async () => {
    open(<LoginPage />, `/login${QUERY}`, anonymous)

    expect(screen.getByText('Entre com a sua conta da Central para abrir o sistema.')).toBeVisible()
    expect(await screen.findByRole('link', { name: 'Criar conta' })).toHaveAttribute('href', `/criar-conta${QUERY}`)
    expect(leaveFor).not.toHaveBeenCalled()
  })

  it('o cadastro leva o pedido de volta ao login', () => {
    open(<SignupPage />, `/criar-conta${QUERY}`, anonymous)

    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', `/login${QUERY}`)
    expect(leaveFor).not.toHaveBeenCalled()
  })

  it.each([
    ['login', LoginPage, '/login'],
    ['cadastro', SignupPage, '/criar-conta'],
  ])('depois do %s, volta ao sistema em vez de ir ao início', (_name, Page, path) => {
    open(<Page />, path + QUERY, signedIn)

    expect(leaveFor).toHaveBeenCalledExactlyOnceWith(PENDING)
    expect(screen.getByRole('status')).toHaveTextContent('Abrindo o sistema…')
  })

  it.each([
    ['login', LoginPage, '/login'],
    ['cadastro', SignupPage, '/criar-conta'],
  ])('no %s, um destino de fora é ignorado', (_name, Page, path) => {
    open(<Page />, `${path}?continuar=https%3A%2F%2Fgolpe.exemplo`, signedIn)

    expect(leaveFor).not.toHaveBeenCalled()
  })
})
