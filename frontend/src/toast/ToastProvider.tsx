import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ToastContext, type ToastApi, type ToastKind, type ToastOptions } from './context'
import styles from './Toaster.module.css'

interface Toast {
  id: string
  kind: ToastKind
  message: string
  description?: string
  duration: number
}

interface Announcement {
  key: number
  text: string
  urgent: boolean
}

const DEFAULT_DURATION: Record<ToastKind, number> = { success: 5000, info: 5000, error: 8000 }

/** Mais que isso empilha demais: o aviso mais antigo sai. */
export const MAX_TOASTS = 3

let lastId = 0

/**
 * Guarda os avisos e os mostra no canto da tela. Leitores de tela ouvem cada
 * aviso por duas regiões `aria-live` que ficam sempre na página: a educada
 * (sucesso, informação) e a urgente (erros).
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const [announcement, setAnnouncement] = useState<Announcement | null>(null)

  const dismiss = useCallback((id: string) => {
    setToasts((list) => list.filter((toast) => toast.id !== id))
  }, [])

  const show = useCallback((kind: ToastKind, message: string, options: ToastOptions = {}) => {
    lastId += 1
    const toast: Toast = {
      id: `toast-${lastId}`,
      kind,
      message,
      description: options.description,
      duration: options.duration ?? DEFAULT_DURATION[kind],
    }
    setToasts((list) => [...list, toast].slice(-MAX_TOASTS))
    setAnnouncement((current) => ({
      key: (current?.key ?? 0) + 1,
      text: toast.description ? `${message} ${toast.description}` : message,
      urgent: kind === 'error',
    }))
    return toast.id
  }, [])

  const api = useMemo<ToastApi>(
    () => ({
      success: (message, options) => show('success', message, options),
      error: (message, options) => show('error', message, options),
      info: (message, options) => show('info', message, options),
      dismiss,
    }),
    [show, dismiss],
  )

  return (
    <ToastContext value={api}>
      {children}

      {toasts.length > 0 && (
        <section className={styles.viewport} aria-label="Notificações">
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

  useEffect(() => {
    if (paused) return
    const startedAt = Date.now()
    const timer = window.setTimeout(() => onDismiss(toast.id), remaining.current)
    return () => {
      window.clearTimeout(timer)
      remaining.current -= Date.now() - startedAt
    }
  }, [paused, toast.id, onDismiss])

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
      <span className={styles.lamp} aria-hidden="true" />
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
