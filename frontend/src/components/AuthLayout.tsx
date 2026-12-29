import { Outlet } from 'react-router'
import { APP_NAME } from '../lib/appName'
import { ThemeToggle } from './ThemeToggle'
import { Wordmark } from './Wordmark'
import styles from './AuthLayout.module.css'

/** Painel decorativo de 4 fileiras × 6 portas; a acesa fica na 2ª fileira. */
const PORT_COUNT = 24
const LIT_PORT = 9

/**
 * Moldura das telas de entrada (login e cadastro). Fica montada ao trocar de
 * uma para a outra: só o formulário muda.
 */
export function AuthLayout() {
  return (
    <div className={styles.page}>
      <section className={styles.brand} aria-label={APP_NAME}>
        <Wordmark size="large" as="h1" />
        <div className={styles.ports} aria-hidden="true">
          {Array.from({ length: PORT_COUNT }, (_, index) => (
            <span key={index} className={index === LIT_PORT ? `${styles.ring} ${styles.lit}` : styles.ring} />
          ))}
        </div>
        <p className={styles.tagline}>Um único acesso para todos os seus apps.</p>
      </section>

      <main className={styles.formArea}>
        <div className={styles.toolbar}>
          <ThemeToggle />
        </div>
        <Outlet />
      </main>
    </div>
  )
}
