import { useEffect, useId, useState, type ReactNode } from 'react'
import styles from './Dialog.module.css'

interface DialogProps {
  title: string
  /** Chamado depois que o diálogo fecha (Esc, botão Fechar ou `close()`). */
  onClose: () => void
  /** Recebe `close`, que fecha o diálogo devolvendo o foco a quem o abriu. */
  children: (close: () => void) => ReactNode
}

/**
 * Diálogo modal com o <dialog> nativo: prende o foco, fecha com Esc e devolve
 * o foco ao botão que o abriu. Monte-o só enquanto deve aparecer. O campo com
 * `data-autofocus` recebe o foco ao abrir.
 */
export function Dialog({ title, onClose, children }: DialogProps) {
  // O elemento fica em estado (callback ref): `close` pode ir para os filhos no render.
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null)
  const titleId = useId()

  useEffect(() => {
    if (!dialog || dialog.open) return
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
  }, [dialog])

  const close = () => dialog?.close()

  return (
    <dialog ref={setDialog} className={styles.dialog} aria-labelledby={titleId} onClose={onClose}>
      <div className={styles.header}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <button type="button" className={styles.close} onClick={close} aria-label="Fechar">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </button>
      </div>
      {children(close)}
    </dialog>
  )
}
