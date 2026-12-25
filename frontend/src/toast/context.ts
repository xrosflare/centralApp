import { createContext, useContext } from 'react'

/**
 * O tipo decide a cor da lâmpada, no padrão de status da Central: verde
 * (`success`) deu certo; âmbar pede atenção (`warning`) ou diz que uma ação
 * está demorando (`loading`); vermelho (`error`) deu errado.
 */
export type ToastKind = 'success' | 'warning' | 'error' | 'loading'

export interface ToastOptions {
  /** Linha menor, abaixo da mensagem. */
  description?: string
  /** Tempo na tela, em milissegundos. Padrão: 5 s; atenção e erro ficam 8 s. */
  duration?: number
}

/** Texto de um aviso: só a mensagem, ou a mensagem com uma descrição. */
export type ToastContent = string | { message: string; description?: string }

export interface ActionMessages<T> {
  /** Aviso âmbar, mostrado só se a ação passar de 1 s. */
  loading: ToastContent
  success: ToastContent | ((result: T) => ToastContent)
  /** `null`: sem aviso vermelho (outro aviso já explica), e a espera some. */
  error: ToastContent | ((error: unknown) => ToastContent | null)
}

/**
 * Avisos sobre o resultado de uma ação ("Usuário criado", "Você saiu"). Erros
 * de formulário aparecem também ao lado do campo; o toast garante que a
 * pessoa perceba o resultado mesmo se a tela mudar.
 */
export interface ToastApi {
  success: (message: string, options?: ToastOptions) => string
  warning: (message: string, options?: ToastOptions) => string
  error: (message: string, options?: ToastOptions) => string
  /**
   * Acompanha uma ação: se ela demorar, mostra o aviso âmbar de espera, e o
   * mesmo aviso vira verde ou vermelho quando ela termina. Rápida, mostra só
   * o resultado. Devolve a própria promessa, para quem chamou tratar o erro.
   */
  action: <T>(promise: Promise<T>, messages: ActionMessages<T>) => Promise<T>
  dismiss: (id: string) => void
}

export const ToastContext = createContext<ToastApi | null>(null)

export function useToast(): ToastApi {
  const value = useContext(ToastContext)
  if (!value) throw new Error('useToast precisa estar dentro de <ToastProvider>')
  return value
}
