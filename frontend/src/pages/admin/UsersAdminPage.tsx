import { useMemo, useState } from 'react'
import type { AdminUser } from '../../api/types'
import { useAuth } from '../../auth/context'
import { normalize, plural } from '../../lib/format'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { Lamp } from './Lamp'
import { UserDialog } from './UserDialog'
import { upsert, useAdminData } from './useAdminData'
import styles from './Admin.module.css'

function summarize(users: AdminUser[]): string {
  const admins = users.filter((user) => user.role === 'admin').length
  const inactive = users.filter((user) => !user.isActive).length
  const details = [
    admins > 0 && plural(admins, 'administrador', 'administradores'),
    inactive > 0 && plural(inactive, 'inativo', 'inativos'),
  ].filter(Boolean)
  return `${plural(users.length, 'usuário', 'usuários')}${details.length ? `, ${details.join(' e ')}` : ''}.`
}

export function UsersAdminPage() {
  useDocumentTitle('Usuários')
  const { state: auth, updateUser } = useAuth()
  const { state, retry, update } = useAdminData()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<AdminUser | 'new' | null>(null)
  const [flash, setFlash] = useState<string | null>(null)

  const visible = useMemo(() => {
    if (state.status !== 'ready') return []
    const term = normalize(query.trim())
    if (!term) return state.users
    return state.users.filter((user) =>
      normalize(`${user.name} ${user.username ?? ''} ${user.email}`).includes(term),
    )
  }, [state, query])

  if (auth.status !== 'authenticated') return null
  const me = auth.user

  function handleSaved(user: AdminUser, created: boolean) {
    update((data) => ({ ...data, users: upsert(data.users, user) }))
    if (user.id === me.id) updateUser(user)
    setFlash(created ? `Usuário “${user.name}” criado.` : `Alterações em “${user.name}” salvas.`)
  }

  function handleDeleted(user: AdminUser) {
    update((data) => ({ ...data, users: data.users.filter((current) => current.id !== user.id) }))
    setFlash(`Usuário “${user.name}” excluído.`)
  }

  return (
    <section aria-labelledby="admin-users-title">
      <div className={styles.toolbar}>
        <div>
          <h1 id="admin-users-title" className={styles.title}>
            Usuários
          </h1>
          <p className={styles.summary}>
            {state.status === 'ready' ? summarize(state.users) : 'Quem pode entrar na Central e o que cada um vê.'}
          </p>
        </div>
        <div className={styles.actions}>
          {state.status === 'ready' && state.users.length > 0 && (
            <>
              <label htmlFor="user-search" className="visually-hidden">
                Buscar usuário
              </label>
              <input
                id="user-search"
                type="search"
                className={styles.search}
                placeholder="Buscar por nome ou e-mail"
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
            Novo usuário
          </button>
        </div>
      </div>

      <div role="status">{flash && <p className={styles.flash}>{flash}</p>}</div>

      {state.status === 'loading' && <p className={styles.status}>Carregando usuários…</p>}

      {state.status === 'error' && (
        <div className={styles.empty} role="alert">
          <h2 className={styles.emptyTitle}>Os usuários não carregaram</h2>
          <p>{state.message}</p>
          <button type="button" className={`${styles.button} ${styles.primary}`} onClick={retry}>
            Tentar de novo
          </button>
        </div>
      )}

      {state.status === 'ready' &&
        (visible.length === 0 ? (
          <p className={styles.status}>Nenhum usuário encontrado para “{query.trim()}”.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Nome</th>
                  <th scope="col" className={styles.optional}>
                    Usuário
                  </th>
                  <th scope="col" className={styles.optional}>
                    Perfil
                  </th>
                  <th scope="col" className={styles.optional}>
                    Sistemas
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="visually-hidden">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((user) => {
                  const systemNames = user.systems.map((system) => system.name).join(', ')
                  return (
                    <tr key={user.id}>
                      <td>
                        <span className={styles.strong}>
                          {user.name}
                          {user.id === me.id && <span className={styles.you}>(você)</span>}
                        </span>
                        <span className={styles.sub}>{user.email}</span>
                      </td>
                      <td className={styles.optional}>
                        {user.username ?? <span className={styles.muted}>Não definido</span>}
                      </td>
                      <td className={styles.optional}>{user.role === 'admin' ? 'Administrador' : 'Usuário comum'}</td>
                      <td className={styles.optional}>
                        {user.role === 'admin' ? (
                          <span className={styles.muted}>Todos os ativos</span>
                        ) : systemNames ? (
                          <span className={styles.truncate} title={systemNames}>
                            {systemNames}
                          </span>
                        ) : (
                          <span className={styles.muted}>Nenhum</span>
                        )}
                      </td>
                      <td>
                        <Lamp on={user.isActive}>{user.isActive ? 'Ativo' : 'Inativo'}</Lamp>
                      </td>
                      <td className={styles.actionCell}>
                        <button
                          type="button"
                          className={`${styles.button} ${styles.secondary} ${styles.small}`}
                          onClick={() => setEditing(user)}
                        >
                          Editar<span className="visually-hidden"> {user.name}</span>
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
        <UserDialog
          user={editing === 'new' ? null : editing}
          systems={state.systems}
          currentUserId={me.id}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
        />
      )}
    </section>
  )
}
