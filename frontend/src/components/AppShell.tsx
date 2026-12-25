import { Link, NavLink, Outlet } from 'react-router'
import { useAuth } from '../auth/context'
import { ThemeToggle } from './ThemeToggle'
import { Wordmark } from './Wordmark'
import styles from './AppShell.module.css'

/** Moldura das telas de quem está logado: cabeçalho fixo e a página da rota. */
export function AppShell() {
  const { state, logout } = useAuth()
  if (state.status !== 'authenticated') return null
  const { user } = state
  const isAdmin = user.role === 'admin'

  return (
    <>
      <header className={styles.header}>
        <Link to="/" className={styles.home} aria-label="Central: meus sistemas">
          <Wordmark />
        </Link>

        {isAdmin && (
          <nav className={styles.nav} aria-label="Principal">
            <NavLink to="/" end className={styles.navLink}>
              Meus sistemas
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
          <button type="button" className={styles.logout} onClick={logout}>
            Sair
          </button>
        </div>
      </header>
      <Outlet />
    </>
  )
}
