import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/context'
import { Wordmark } from '../components/Wordmark'
import styles from './LoginPage.module.css'

/** Painel decorativo de 4 fileiras × 6 portas; a acesa fica na 2ª fileira. */
const PORT_COUNT = 24
const LIT_PORT = 9

/** Aceita apenas caminhos internos, para não virar um redirecionamento aberto. */
function safeRedirect(value: unknown): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : '/'
}

export function LoginPage() {
  const { state, login } = useAuth()
  const location = useLocation()
  const [loginValue, setLoginValue] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  if (state.status === 'authenticated') {
    const from = (location.state as { from?: unknown } | null)?.from
    return <Navigate to={safeRedirect(from)} replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setPending(true)
    try {
      await login(loginValue, password)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível entrar. Tente de novo.')
      setPending(false)
    }
  }

  return (
    <div className={styles.page}>
      <section className={styles.brand} aria-label="Central">
        <Wordmark size="large" as="h1" />
        <div className={styles.ports} aria-hidden="true">
          {Array.from({ length: PORT_COUNT }, (_, index) => (
            <span key={index} className={index === LIT_PORT ? `${styles.ring} ${styles.lit}` : styles.ring} />
          ))}
        </div>
        <p className={styles.tagline}>Um único acesso para todos os seus sistemas.</p>
      </section>

      <main className={styles.formArea}>
        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.heading}>
            <h2 className={styles.title}>Entrar</h2>
            <p className={styles.subtitle}>Use seu usuário ou e-mail e a senha cadastrados na Central.</p>
          </div>

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          <div className={styles.field}>
            <label htmlFor="login">Usuário ou e-mail</label>
            <input
              id="login"
              className={styles.input}
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              autoFocus
              value={loginValue}
              onChange={(event) => setLoginValue(event.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="password">Senha</label>
            <div className={styles.passwordWrap}>
              <input
                id="password"
                className={styles.input}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                type="button"
                className={styles.reveal}
                aria-pressed={showPassword}
                aria-controls="password"
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
          </div>

          <button type="submit" className={styles.submit} disabled={pending}>
            {pending ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
      </main>
    </div>
  )
}
