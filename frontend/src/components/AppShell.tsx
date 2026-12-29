import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { useApiBusy } from '../api/useApiBusy'
import { useAuth } from '../auth/context'
import { APP_NAME } from '../lib/appName'
import { ThemeToggle } from './ThemeToggle'
import { useHeaderBottom } from './useHeaderBottom'
import { Wordmark } from './Wordmark'
import styles from './AppShell.module.css'

/** Moldura das telas de quem está logado: cabeçalho fixo e a página da rota. */
export function AppShell() {
  const { state, logout } = useAuth()
  const busy = useApiBusy()
  const [leaving, setLeaving] = useState(false)
  // Callback ref: a medida começa quando o cabeçalho existe de fato.
  const [header, setHeader] = useState<HTMLElement | null>(null)
  useHeaderBottom(header)
  if (state.status !== 'authenticated') return null
  const { user } = state
  const isAdmin = user.role === 'admin'

  async function handleLogout() {
    setLeaving(true)
    // Deu certo: a tela troca para o login. Falhou: o aviso explica, e o botão volta.
    if (!(await logout())) setLeaving(false)
  }

  return (
    <>
      <header ref={setHeader} className={styles.header}>
        <Link to="/" className={styles.home} aria-label={`${APP_NAME}: meus apps`}>
          <Wordmark />
        </Link>

        {isAdmin && (
          <nav className={styles.nav} aria-label="Principal">
            <NavLink to="/" end className={styles.navLink}>
              Meus apps
            </NavLink>
            <NavLink to="/admin" className={styles.navLink}>
              Administração
            </NavLink>
          </nav>
        )}

        <div className={styles.account}>
          <ThemeToggle />
          <div className={styles.identity}>
            <span className={styles.userName}>{user.name}</span>
            {isAdmin && <span className={styles.role}>Administrador</span>}
          </div>
          <button type="button" className={styles.logout} disabled={leaving} onClick={() => void handleLogout()}>
            {leaving ? 'Saindo…' : 'Sair'}
          </button>
        </div>

        {/* A linha âmbar (atenção: esperando a API) corre na base do cabeçalho. */}
        {busy && <span className={styles.activity} aria-hidden="true" data-testid="atividade-da-api" />}
      </header>
      <Outlet />
    </>
  )
}
