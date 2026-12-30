import { Outlet } from 'react-router'
import { APP_NAME } from '../lib/appName'
import { Collage } from './Collage'
import { ThemeToggle } from './ThemeToggle'
import { Wordmark } from './Wordmark'
import styles from './AuthLayout.module.css'

/**
 * Moldura das telas de entrada (login e cadastro). Fica montada ao trocar de
 * uma para a outra: só o formulário muda.
 */
export function AuthLayout() {
  return (
    <div className={styles.page}>
      <section className={styles.brand} aria-label={APP_NAME}>
        <Collage />
        <Wordmark size="large" as="h1" />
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
