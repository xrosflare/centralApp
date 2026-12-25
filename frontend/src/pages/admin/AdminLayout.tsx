import { NavLink, Outlet } from 'react-router'
import styles from './Admin.module.css'

/** Moldura da administração: as abas e a seção escolhida. */
export function AdminLayout() {
  return (
    <main className={styles.main}>
      <nav className={styles.tabs} aria-label="Administração">
        <NavLink to="/admin/usuarios" className={styles.tab}>
          Usuários
        </NavLink>
        <NavLink to="/admin/sistemas" className={styles.tab}>
          Sistemas
        </NavLink>
      </nav>
      <Outlet />
    </main>
  )
}
