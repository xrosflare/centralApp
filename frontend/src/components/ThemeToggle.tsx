import { setTheme, useTheme } from '../theme/useTheme'
import styles from './ThemeToggle.module.css'

/**
 * Interruptor do modo escuro, no vocabulário do painel: ligado, a chave vai
 * para a direita e a lâmpada âmbar acende. Herda a cor do lugar onde está
 * (cabeçalho escuro ou fundo da página).
 */
export function ThemeToggle() {
  const dark = useTheme() === 'dark'

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      className={styles.toggle}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
    >
      <span className={styles.label}>Modo escuro</span>
      <span className={styles.track} aria-hidden="true">
        <span className={styles.knob} />
      </span>
    </button>
  )
}
