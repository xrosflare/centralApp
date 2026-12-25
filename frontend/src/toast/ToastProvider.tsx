import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ToastContext, type ToastApi, type ToastContent, type ToastKind, type ToastOptions } from './context'
import styles from './Toaster.module.css'

interface Toast {
  id: string
  kind: ToastKind
  message: string
  description?: string
  duration: number
  /** Sobe quando o aviso muda no lugar (espera que virou resultado). */
  version: number
}

interface Announcement {
  key: number
  text: string
  urgent: boolean
}

const DEFAULT_DURATION: Record<ToastKind, number> = {
  success: 5000,
  warning: 8000,
  error: 8000,
  // A espera fica até a ação terminar.
  loading: Number.POSITIVE_INFINITY,
}

/** Mais que isso empilha demais: o aviso mais antigo sai. */
export const MAX_TOASTS = 3

/** Ação mais rápida que isso não mostra a espera, só o resultado. */
export const SLOW_ACTION_MS = 1000

let lastId = 0

function nextId() {
  lastId += 1
  return `toast-${lastId}`
}

/** A mensagem pode ser fixa ou depender do resultado da ação. */
function resolve<T, C>(source: C | ((value: T) => C), value: T): C {
  return typeof source === 'function' ? (source as (value: T) => C)(value) : source
}

/**
 * Guarda os avisos e os mostra no canto superior direito, logo abaixo do
 * cabeçalho. Leitores de tela ouvem cada aviso por duas regiões `aria-live`
 * que ficam sempre na página: a educada e a urgente (erros).
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const [announcement, setAnnouncement] = useState<Announcement | null>(null)
  const viewport = useRef<HTMLElement>(null)
  const raised = useRef<HTMLElement | null>(null)
  const newest = toasts.at(-1)?.id
  // Navegador sem popover (ou o jsdom dos testes, que esconde o elemento mas
  // não sabe abri-lo): os avisos ficam por cima só pelo z-index.
  const popover = typeof HTMLElement.prototype.showPopover === 'function' ? 'manual' : undefined

  // Os avisos ficam na camada do topo do navegador (popover), para não
  // ficarem atrás do fundo escuro de um diálogo aberto. Um diálogo aberto
  // depois deles fica por cima: o aviso seguinte os traz de volta à frente.
  // (Os diálogos da Central são sempre modais, abertos com showModal.)
  useLayoutEffect(() => {
    const element = viewport.current
    if (!element || !element.hasAttribute('popover')) return
    if (raised.current === element) {
      if (!document.querySelector('dialog[open]')) return
      element.hidePopover()
    }
    element.showPopover()
    raised.current = element
  }, [newest])

  const dismiss = useCallback((id: string) => {
    setToasts((list) => list.filter((toast) => toast.id !== id))
  }, [])

  /** Cria o aviso ou, se o id já estiver na tela, troca o conteúdo dele. */
  const show = useCallback((kind: ToastKind, content: ToastContent, options: ToastOptions & { id?: string } = {}) => {
    const id = options.id ?? nextId()
    const { message, description = options.description } = typeof content === 'string' ? { message: content } : content
    setToasts((list) => {
      const current = list.find((toast) => toast.id === id)
      const toast: Toast = {
        id,
        kind,
        message,
        description,
        duration: options.duration ?? DEFAULT_DURATION[kind],
        version: (current?.version ?? 0) + 1,
      }
      if (current) return list.map((item) => (item.id === id ? toast : item))
      return [...list, toast].slice(-MAX_TOASTS)
    })
    setAnnouncement((previous) => ({
      key: (previous?.key ?? 0) + 1,
      text: description ? `${message} ${description}` : message,
      urgent: kind === 'error',
    }))
    return id
  }, [])

  const api = useMemo<ToastApi>(
    () => ({
      success: (message, options) => show('success', message, options),
      warning: (message, options) => show('warning', message, options),
      error: (message, options) => show('error', message, options),
      action: (promise, messages) => {
        const id = nextId()
        const slow = window.setTimeout(() => show('loading', messages.loading, { id }), SLOW_ACTION_MS)
        promise.then(
          (result) => {
            window.clearTimeout(slow)
            show('success', resolve(messages.success, result), { id })
          },
          (error: unknown) => {
            window.clearTimeout(slow)
            const content = resolve(messages.error, error)
            if (content) show('error', content, { id })
            else dismiss(id)
          },
        )
        return promise
      },
      dismiss,
    }),
    [show, dismiss],
  )

  return (
    <ToastContext value={api}>
      {children}

      {toasts.length > 0 && (
        <section ref={viewport} className={styles.viewport} aria-label="Notificações" popover={popover}>
          <ol className={styles.list}>
            {toasts.map((toast) => (
              <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
            ))}
          </ol>
        </section>
      )}

      {/* Trocar o <p> (key nova) faz o leitor de tela repetir até um aviso igual ao anterior. */}
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement && !announcement.urgent && <p key={announcement.key}>{announcement.text}</p>}
      </div>
      <div className="visually-hidden" aria-live="assertive" aria-atomic="true">
        {announcement?.urgent && <p key={announcement.key}>{announcement.text}</p>}
      </div>
    </ToastContext>
  )
}

/** Um aviso. Some sozinho, mas não enquanto o ponteiro ou o foco estiver nele. */
function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: string) => void }) {
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const paused = hovered || focused
  const remaining = useRef(toast.duration)
  const version = useRef(toast.version)

  useEffect(() => {
    // A espera virou resultado: o prazo recomeça com a duração do resultado.
    if (version.current !== toast.version) {
      version.current = toast.version
      remaining.current = toast.duration
    }
    if (paused || !Number.isFinite(remaining.current)) return
    const startedAt = Date.now()
    const timer = window.setTimeout(() => onDismiss(toast.id), remaining.current)
    return () => {
      window.clearTimeout(timer)
      remaining.current -= Date.now() - startedAt
    }
  }, [paused, toast.id, toast.version, toast.duration, onDismiss])

  return (
    <li
      className={styles.toast}
      data-kind={toast.kind}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
      }}
    >
      {/* key nova a cada mudança: a lâmpada pisca de novo ao trocar de cor. */}
      <span key={toast.version} className={styles.lamp} data-changed={toast.version > 1 || undefined} aria-hidden="true" />
      <div className={styles.text}>
        <p className={styles.message}>{toast.message}</p>
        {toast.description && <p className={styles.description}>{toast.description}</p>}
      </div>
      <button type="button" className={styles.close} aria-label="Fechar aviso" onClick={() => onDismiss(toast.id)}>
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      </button>
    </li>
  )
}
