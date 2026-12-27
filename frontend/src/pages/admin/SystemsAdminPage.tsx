import { useMemo, useState } from 'react'
import type { AdminSystem, System } from '../../api/types'
import { SystemSocket } from '../../components/SystemSocket'
import { normalize, plural, safeHost } from '../../lib/format'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { IntegrationDialog } from './IntegrationDialog'
import { Lamp } from './Lamp'
import { SystemDialog } from './SystemDialog'
import { upsert, useAdminData } from './useAdminData'
import styles from './Admin.module.css'

function summarize(systems: System[]): string {
  const inactive = systems.filter((system) => !system.isActive).length
  const total = plural(systems.length, 'sistema', 'sistemas')
  return inactive > 0 ? `${total}, ${plural(inactive, 'inativo', 'inativos')}.` : `${total}.`
}

export function SystemsAdminPage() {
  useDocumentTitle('Sistemas')
  const { state, retry, update } = useAdminData()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<AdminSystem | 'new' | null>(null)
  const [integrating, setIntegrating] = useState<AdminSystem | null>(null)

  /** Quantos usuários têm cada sistema liberado. */
  const access = useMemo(() => {
    const counts = new Map<string, number>()
    if (state.status !== 'ready') return counts
    for (const user of state.users) {
      for (const system of user.systems) counts.set(system.id, (counts.get(system.id) ?? 0) + 1)
    }
    return counts
  }, [state])

  const visible = useMemo(() => {
    if (state.status !== 'ready') return []
    const term = normalize(query.trim())
    if (!term) return state.systems
    return state.systems.filter((system) =>
      normalize(`${system.name} ${system.description ?? ''} ${system.url}`).includes(term),
    )
  }, [state, query])

  function handleSaved(system: AdminSystem) {
    update((data) => ({
      ...data,
      systems: upsert(data.systems, system),
      // O nome também aparece na lista de sistemas de cada usuário.
      users: data.users.map((user) => ({
        ...user,
        systems: user.systems.map((current) => (current.id === system.id ? { ...current, name: system.name } : current)),
      })),
    }))
  }

  function handleDeleted(system: System) {
    update((data) => ({
      systems: data.systems.filter((current) => current.id !== system.id),
      users: data.users.map((user) => ({
        ...user,
        systems: user.systems.filter((current) => current.id !== system.id),
      })),
    }))
  }

  return (
    <section aria-labelledby="admin-systems-title">
      <div className={styles.toolbar}>
        <div>
          <h1 id="admin-systems-title" className={styles.title}>
            Sistemas
          </h1>
          <p className={styles.summary}>
            {state.status === 'ready' ? summarize(state.systems) : 'Os atalhos que aparecem na tela inicial.'}
          </p>
        </div>
        <div className={styles.actions}>
          {state.status === 'ready' && state.systems.length > 0 && (
            <>
              <label htmlFor="system-search" className="visually-hidden">
                Buscar sistema
              </label>
              <input
                id="system-search"
                type="search"
                className={styles.search}
                placeholder="Buscar por nome ou endereço"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </>
          )}
          <button
            type="button"
            className={`${styles.button} ${styles.primary}`}
            disabled={state.status !== 'ready'}
            onClick={() => setEditing('new')}
          >
            Novo sistema
          </button>
        </div>
      </div>

      {state.status === 'loading' && <p className={styles.status}>Carregando sistemas…</p>}

      {state.status === 'error' && (
        <div className={styles.empty} role="alert">
          <h2 className={styles.emptyTitle}>Os sistemas não carregaram</h2>
          <p>{state.message}</p>
          <button type="button" className={`${styles.button} ${styles.primary}`} onClick={retry}>
            Tentar de novo
          </button>
        </div>
      )}

      {state.status === 'ready' && state.systems.length === 0 && (
        <div className={styles.empty}>
          <h2 className={styles.emptyTitle}>Nenhum sistema cadastrado</h2>
          <p>Cadastre o primeiro: ele vira um atalho na tela inicial de quem tiver acesso.</p>
          <button type="button" className={`${styles.button} ${styles.primary}`} onClick={() => setEditing('new')}>
            Cadastrar sistema
          </button>
        </div>
      )}

      {state.status === 'ready' &&
        state.systems.length > 0 &&
        (visible.length === 0 ? (
          <p className={styles.status}>Nenhum sistema encontrado para “{query.trim()}”.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Sistema</th>
                  <th scope="col" className={styles.optional}>
                    Endereço
                  </th>
                  <th scope="col" className={styles.optional}>
                    Acesso
                  </th>
                  <th scope="col" className={styles.optional}>
                    Login
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="visually-hidden">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((system) => {
                  const host = safeHost(system.url)
                  const count = access.get(system.id) ?? 0
                  return (
                    <tr key={system.id}>
                      <td>
                        <div className={styles.systemCell}>
                          <SystemSocket key={system.iconUrl ?? ''} name={system.name} iconUrl={system.iconUrl} size="sm" />
                          <span>
                            <span className={styles.strong}>{system.name}</span>
                            {system.description && (
                              <span className={`${styles.sub} ${styles.truncate}`} title={system.description}>
                                {system.description}
                              </span>
                            )}
                          </span>
                        </div>
                      </td>
                      <td className={styles.optional}>
                        {host ? (
                          <a className={styles.link} href={system.url} target="_blank" rel="noopener noreferrer">
                            {host}
                            <span className="visually-hidden"> (abre em nova aba)</span>
                          </a>
                        ) : (
                          <span className={styles.muted}>Endereço inválido</span>
                        )}
                      </td>
                      <td className={styles.optional}>
                        {count > 0 ? (
                          plural(count, 'usuário', 'usuários')
                        ) : (
                          <span className={styles.muted}>Ninguém liberado</span>
                        )}
                      </td>
                      <td className={styles.optional}>
                        {system.integration ? 'Central' : <span className={styles.muted}>Próprio</span>}
                      </td>
                      <td>
                        <Lamp on={system.isActive}>{system.isActive ? 'Ativo' : 'Inativo'}</Lamp>
                      </td>
                      <td className={styles.actionCell}>
                        <button
                          type="button"
                          className={`${styles.button} ${styles.secondary} ${styles.small}`}
                          onClick={() => setEditing(system)}
                        >
                          Editar{' '}
                          <span className="visually-hidden">{system.name}</span>
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ))}

      {editing && state.status === 'ready' && (
        <SystemDialog
          system={editing === 'new' ? null : editing}
          accessCount={editing === 'new' ? 0 : (access.get(editing.id) ?? 0)}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
          onIntegration={setIntegrating}
        />
      )}

      {integrating && (
        <IntegrationDialog system={integrating} onClose={() => setIntegrating(null)} onSaved={handleSaved} />
      )}
    </section>
  )
}
