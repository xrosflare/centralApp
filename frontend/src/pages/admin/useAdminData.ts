import { useCallback, useEffect, useState } from 'react'
import { ApiError, systemsApi, usersApi } from '../../api/client'
import type { AdminSystem, AdminUser } from '../../api/types'

export interface AdminData {
  users: AdminUser[]
  systems: AdminSystem[]
}

type State = { status: 'loading' } | { status: 'error'; message: string } | ({ status: 'ready' } & AdminData)

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'pt-BR')

/** Substitui (ou acrescenta) um item na lista, mantendo a ordem por nome. */
export function upsert<T extends { id: string; name: string }>(list: T[], item: T): T[] {
  return [...list.filter((current) => current.id !== item.id), item].sort(byName)
}

/**
 * Usuários e sistemas, carregados juntos: a tela de usuários precisa dos
 * sistemas para liberar acesso, e a de sistemas conta quem tem acesso.
 */
export function useAdminData() {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    Promise.all([usersApi.list(), systemsApi.list()]).then(
      ([users, systems]) => {
        if (!cancelled) setState({ status: 'ready', users, systems })
      },
      (error: unknown) => {
        if (cancelled) return
        setState({
          status: 'error',
          message: error instanceof ApiError ? error.message : 'Não foi possível carregar os dados.',
        })
      },
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((value) => value + 1)
  }, [])

  /** Aplica uma alteração já salva na API, sem recarregar tudo. */
  const update = useCallback((change: (data: AdminData) => AdminData) => {
    setState((current) => (current.status === 'ready' ? { status: 'ready', ...change(current) } : current))
  }, [])

  return { state, retry, update }
}
