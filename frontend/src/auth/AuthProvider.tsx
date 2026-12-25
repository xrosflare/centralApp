import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ApiError, authApi, onUnauthorized, tokenStorage } from '../api/client'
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

  const login = useCallback(async (loginValue: string, password: string) => {
    const { accessToken, user } = await authApi.login(loginValue, password)
    tokenStorage.set(accessToken)
    setState({ status: 'authenticated', user })
  }, [])

  const value = useMemo(() => ({ state, login, logout }), [state, login, logout])
  return <AuthContext value={value}>{children}</AuthContext>
}
