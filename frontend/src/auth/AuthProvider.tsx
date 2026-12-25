import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { authApi, onUnauthorized } from '../api/client'
import type { LoginResponse, SignupData, User } from '../api/types'
import { useToast } from '../toast/context'
import { failure } from '../toast/failure'
import { AuthContext, type AuthState } from './context'

/** Onde o login antigo guardava o JWT. Hoje a sessão é um cookie HttpOnly. */
export const LEGACY_TOKEN_KEY = 'central.token'

export function AuthProvider({ children }: { children: ReactNode }) {
  const toast = useToast()
  const [state, setState] = useState<AuthState>({ status: 'loading' })
  // Lido pelos callbacks (nunca no render) para saber se havia sessão aberta.
  const status = useRef(state.status)

  useEffect(() => {
    status.current = state.status
  }, [state.status])

  const end = useCallback(() => {
    status.current = 'anonymous'
    setState({ status: 'anonymous' })
  }, [])

  // 401 com a sessão aberta: ela acabou no servidor (tempo sem uso, saiu em
  // outra aba, usuário desativado). Várias chamadas juntas avisam uma vez só.
  useEffect(() => {
    onUnauthorized(() => {
      if (status.current !== 'authenticated') return
      end()
      toast.warning('Sua sessão terminou. Entre novamente.')
    })
    return () => onUnauthorized(null)
  }, [end, toast])

  // Ao abrir a página, pergunta à API se o cookie de sessão ainda vale.
  useEffect(() => {
    localStorage.removeItem(LEGACY_TOKEN_KEY)
    let cancelled = false
    authApi.me().then(
      (user) => {
        if (!cancelled) setState({ status: 'authenticated', user })
      },
      () => {
        if (!cancelled) setState({ status: 'anonymous' })
      },
    )
    return () => {
      cancelled = true
    }
  }, [])

  const startSession = useCallback(({ user }: LoginResponse) => {
    setState({ status: 'authenticated', user })
  }, [])

  const login = useCallback(
    async (loginValue: string, password: string) => startSession(await authApi.login(loginValue, password)),
    [startSession],
  )

  const signup = useCallback(
    async (data: SignupData) => startSession(await authApi.signup(data)),
    [startSession],
  )

  // Só sai depois que a API encerra a sessão: se a chamada falhar, o cookie
  // continua valendo, e fingir a saída deixaria a conta aberta neste navegador.
  // Se a API demorar, o aviso âmbar "Saindo…" vira verde ou vermelho no fim.
  const logout = useCallback(async () => {
    try {
      await toast.action(authApi.logout(), {
        loading: 'Saindo…',
        success: 'Você saiu da Central.',
        error: failure('Não foi possível sair.'),
      })
    } catch {
      return false
    }
    end()
    return true
  }, [end, toast])

  const updateUser = useCallback((user: User) => {
    setState((current) => (current.status === 'authenticated' ? { status: 'authenticated', user } : current))
  }, [])

  const value = useMemo(
    () => ({ state, login, signup, logout, updateUser }),
    [state, login, signup, logout, updateUser],
  )
  return <AuthContext value={value}>{children}</AuthContext>
}
