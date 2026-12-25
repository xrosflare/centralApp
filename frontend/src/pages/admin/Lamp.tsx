import styles from './Admin.module.css'

/** Status como lâmpada: acesa quando ativo. O texto ao lado diz o estado. */
export function Lamp({ on, children }: { on: boolean; children: string }) {
  return <span className={on ? `${styles.lamp} ${styles.lampOn}` : styles.lamp}>{children}</span>
}
