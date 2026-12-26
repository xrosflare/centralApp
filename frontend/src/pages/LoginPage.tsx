import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { ApiError } from '../api/client'
import { ContinueLogin } from '../auth/ContinueLogin'
import { useAuth } from '../auth/context'
import { pendingLogin } from '../auth/continue'
import { useAuthOptions } from '../auth/options'
import { redirectTarget } from '../auth/redirect'
import { PasswordField } from '../components/PasswordField'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useToast } from '../toast/context'
import styles from '../components/Form.module.css'

export function LoginPage() {
  useDocumentTitle('Entrar')
  const { state, login } = useAuth()
  const location = useLocation()
  const options = useAuthOptions()
  const toast = useToast()
  const [loginValue, setLoginValue] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const continueTo = pendingLogin(location.search)

  if (state.status === 'authenticated') {
    if (continueTo) return <ContinueLogin to={continueTo} />
    return <Navigate to={redirectTarget(location.state)} replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setPending(true)
    try {
      await login(loginValue, password)
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Tente de novo.'
      // Ao lado do formulário, para corrigir; e o aviso vermelho, para perceber.
      setError(message)
      toast.error('Não foi possível entrar.', { description: message })
      setPending(false)
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <div className={styles.heading}>
        <h2 className={styles.title}>Entrar</h2>
        <p className={styles.subtitle}>
          {continueTo
            ? 'Entre com a sua conta da Central para abrir o sistema.'
            : 'Use seu usuário ou e-mail e a senha cadastrados na Central.'}
        </p>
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

      <PasswordField
        id="password"
        label="Senha"
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
      />

      <button type="submit" className={styles.submit} disabled={pending}>
        {pending ? 'Entrando…' : 'Entrar'}
      </button>

      {options?.signupEnabled && (
        <div className={styles.switchAccount}>
          <p>Ainda não tem uma conta?</p>
          {/* Leva junto a página que pediu o login, para voltar a ela depois do cadastro. */}
          <Link
            to={{ pathname: '/criar-conta', search: location.search }}
            state={location.state}
            className={styles.secondary}
          >
            Criar conta
          </Link>
        </div>
      )}
    </form>
  )
}
