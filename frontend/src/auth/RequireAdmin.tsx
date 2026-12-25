import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from './context'

/**
 * Só administradores passam; os demais voltam para a tela inicial. É só
 * conveniência: quem garante a regra é a API (403 nas rotas de administração).
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { state } = useAuth()
  if (state.status !== 'authenticated') return null
  if (state.user.role !== 'admin') return <Navigate to="/" replace />
  return children
}
