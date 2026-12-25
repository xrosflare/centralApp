import { createContext, useContext } from 'react'

export type ToastKind = 'success' | 'error' | 'info'

export interface ToastOptions {
  /** Linha menor, abaixo da mensagem. */
  description?: string
  /** Tempo na tela, em milissegundos. Padrão: 5 s; erros ficam 8 s. */
  duration?: number
}

/**
 * Avisos rápidos sobre o resultado de uma ação ("Usuário criado", "Você saiu").
 * Erros de formulário continuam ao lado do campo; toast é para o que a pessoa
 * precisa saber mesmo depois de a tela mudar.
 */
export interface ToastApi {
  success: (message: string, options?: ToastOptions) => string
  error: (message: string, options?: ToastOptions) => string
  info: (message: string, options?: ToastOptions) => string
  dismiss: (id: string) => void
}

export const ToastContext = createContext<ToastApi | null>(null)

export function useToast(): ToastApi {
  const value = useContext(ToastContext)
  if (!value) throw new Error('useToast precisa estar dentro de <ToastProvider>')
  return value
}
