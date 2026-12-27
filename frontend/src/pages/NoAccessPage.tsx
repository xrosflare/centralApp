import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/context'
import { pendingLogin } from '../auth/continue'
import { leaveFor } from '../lib/leave'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import styles from '../components/Form.module.css'

/** A pessoa entrou na Central, mas o sistema que ela abriu não está liberado para ela. */
export function NoAccessPage() {
  useDocumentTitle('Sem acesso')
  const { state, logout } = useAuth()
  const { search } = useLocation()
  const navigate = useNavigate()
  const [leaving, setLeaving] = useState(false)
  const target = pendingLogin(search)

  if (state.status === 'loading') {
    return (
      <p className={styles.passing} role="status">
        Verificando sua sessão…
      </p>
    )
  }
  // Sem um pedido de login em andamento, esta tela não tem o que dizer.
  if (!target) return <Navigate to="/" replace />
  const loginPath = `/login${search}`
  if (state.status === 'anonymous') return <Navigate to={loginPath} replace />

  async function switchAccount() {
    setLeaving(true)
    if (await logout()) void navigate(loginPath, { replace: true })
    else setLeaving(false)
  }

  return (
    <div className={styles.form}>
      <div className={styles.heading}>
        <h2 className={styles.title}>Este sistema não está liberado para você</h2>
        <p className={styles.subtitle}>
          Você entrou como <strong className={styles.who}>{state.user.name}</strong>. Peça a um administrador
          da Central para liberar o seu acesso.
        </p>
      </div>

      <button type="button" className={styles.submit} disabled={leaving} onClick={() => leaveFor(target)}>
        Já liberaram, tentar de novo
      </button>
      <Link to="/" className={styles.secondary}>
        Ver meus sistemas
      </Link>

      <div className={styles.switchAccount}>
        <p>O acesso é de outra conta sua?</p>
        <button
          type="button"
          className={styles.secondary}
          disabled={leaving}
          onClick={() => void switchAccount()}
        >
          {leaving ? 'Saindo…' : 'Entrar com outra conta'}
        </button>
      </div>
    </div>
  )
}
