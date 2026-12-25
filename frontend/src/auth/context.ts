import { createContext, useContext } from 'react'
import type { SignupData, User } from '../api/types'

export type AuthState =
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'authenticated'; user: User }

export interface AuthContextValue {
  state: AuthState
  login: (login: string, password: string) => Promise<void>
  signup: (data: SignupData) => Promise<void>
  /** Atualiza os dados do usuário logado (ex.: editou a própria conta na administração). */
  updateUser: (user: User) => void
  /** Encerra a sessão na API. `false` se não conseguiu (a sessão continua aberta). */
  logout: () => Promise<boolean>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth precisa estar dentro de <AuthProvider>')
  return value
}
