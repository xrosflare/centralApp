import { useEffect, useMemo, useState } from 'react'
import { ApiError, systemsApi } from '../api/client'
import type { System } from '../api/types'
import { useAuth } from '../auth/context'
import { SystemPort, SystemPortPlaceholder } from '../components/SystemPort'
import { ThemeToggle } from '../components/ThemeToggle'
import { Wordmark } from '../components/Wordmark'
import styles from './HomePage.module.css'

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; systems: System[] }

/** A busca só aparece quando a lista fica longa. */
const SEARCH_THRESHOLD = 6

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

export function HomePage() {
  const { state, logout } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [query, setQuery] = useState('')

  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    systemsApi.mine().then(
      (systems) => {
        if (!cancelled) setLoad({ status: 'ready', systems })
      },
      (error: unknown) => {
        if (cancelled) return
        setLoad({
          status: 'error',
          message: error instanceof ApiError ? error.message : 'Não foi possível carregar os sistemas.',
        })
      },
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  function retry() {
    setLoad({ status: 'loading' })
    setAttempt((value) => value + 1)
  }

  const visible = useMemo(() => {
    if (load.status !== 'ready') return []
    const term = normalize(query.trim())
    if (!term) return load.systems
    return load.systems.filter((system) =>
      normalize(`${system.name} ${system.description ?? ''}`).includes(term),
    )
  }, [load, query])

  if (!user) return null
  const firstName = user.name.split(' ')[0]
  const isAdmin = user.role === 'admin'

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Wordmark />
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

      <main className={styles.main}>
        <div className={styles.intro}>
          <div>
            <h1 className={styles.title}>Olá, {firstName}</h1>
            <p className={styles.summary}>
              {load.status === 'ready'
                ? load.systems.length === 1
                  ? '1 sistema disponível para você.'
                  : `${load.systems.length} sistemas disponíveis para você.`
                : 'Escolha um sistema para abrir.'}
            </p>
          </div>

          {load.status === 'ready' && load.systems.length > SEARCH_THRESHOLD && (
            <div className={styles.search}>
              <label htmlFor="search" className="visually-hidden">
                Buscar sistema
              </label>
              <input
                id="search"
                type="search"
                className={styles.searchInput}
                placeholder="Buscar sistema"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          )}
        </div>

        {load.status === 'loading' && (
          <>
            <p className="visually-hidden" role="status">
              Carregando sistemas…
            </p>
            <ul className={styles.panel}>
              <SystemPortPlaceholder />
              <SystemPortPlaceholder />
              <SystemPortPlaceholder />
            </ul>
          </>
        )}

        {load.status === 'error' && (
          <div className={styles.notice} role="alert">
            <h2 className={styles.noticeTitle}>Os sistemas não carregaram</h2>
            <p>{load.message}</p>
            <button type="button" className={styles.retry} onClick={retry}>
              Tentar de novo
            </button>
          </div>
        )}

        {load.status === 'ready' && load.systems.length === 0 && (
          <div className={styles.notice}>
            {isAdmin ? (
              <>
                <h2 className={styles.noticeTitle}>Nenhum sistema cadastrado</h2>
                <p>
                  Cadastre o primeiro pela API, em <code>POST /api/systems</code>, e ele aparece
                  aqui.
                </p>
              </>
            ) : (
              <>
                <h2 className={styles.noticeTitle}>Nenhum sistema liberado para você</h2>
                <p>Quando um administrador liberar o seu acesso a um sistema, ele aparece aqui.</p>
              </>
            )}
          </div>
        )}

        {load.status === 'ready' && load.systems.length > 0 && (
          <>
            {visible.length > 0 ? (
              <ul className={styles.panel}>
                {visible.map((system) => (
                  <SystemPort key={system.id} system={system} />
                ))}
              </ul>
            ) : (
              <p className={styles.noResults} role="status">
                Nenhum sistema encontrado para “{query.trim()}”.
              </p>
            )}
          </>
        )}
      </main>
    </div>
  )
}
