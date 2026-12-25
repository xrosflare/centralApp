import { ApiError } from '../api/client'
import type { ToastContent } from './context'

/**
 * Aviso vermelho de uma ação que falhou: o que não deu certo e, abaixo, o
 * motivo que a API mandou. Num 401 não há aviso vermelho: a sessão acabou, e
 * o aviso âmbar de sessão encerrada já explica.
 */
export function failure(message: string) {
  return (error: unknown): ToastContent | null => {
    if (error instanceof ApiError && error.status === 401) return null
    return { message, description: error instanceof ApiError ? error.message : 'Tente de novo.' }
  }
}
