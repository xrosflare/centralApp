import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ApiError, authApi, onUnauthorized, tokenStorage } from '../api/client'
import type { LoginResponse, SignupData, User } from '../api/types'
import { AuthContext, type AuthState } from './context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() =>
    tokenStorage.get() ? { status: 'loading' } : { status: 'anonymous' },
  )

  const logout = useCallback(() => {
    tokenStorage.clear()
    setState({ status: 'anonymous' })
  }, [])

  // Token recusado pela API em qualquer chamada: encerra a sessão.
  useEffect(() => {
    onUnauthorized(logout)
    return () => onUnauthorized(null)
  }, [logout])

  // Ao abrir a página com um token salvo, confirma com a API quem é o usuário.
  useEffect(() => {
    if (!tokenStorage.get()) return
    let cancelled = false
    authApi
      .me()
      .then((user) => {
        if (!cancelled) setState({ status: 'authenticated', user })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        if (error instanceof ApiError && error.status === 401) tokenStorage.clear()
        setState({ status: 'anonymous' })
      })
    return () => {
      cancelled = true
    }
  }, [])

  const startSession = useCallback(({ accessToken, user }: LoginResponse) => {
    tokenStorage.set(accessToken)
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

  const updateUser = useCallback((user: User) => {
    setState((current) => (current.status === 'authenticated' ? { status: 'authenticated', user } : current))
  }, [])

  const value = useMemo(
    () => ({ state, login, signup, logout, updateUser }),
    [state, login, signup, logout, updateUser],
  )
  return <AuthContext value={value}>{children}</AuthContext>
}
