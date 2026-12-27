import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { ApiError } from '../api/client'
import type { SignupData } from '../api/types'
import { ContinueLogin } from '../auth/ContinueLogin'
import { useAuth } from '../auth/context'
import { pendingLogin } from '../auth/continue'
import { useAuthOptions } from '../auth/options'
import { redirectTarget } from '../auth/redirect'
import { PasswordField } from '../components/PasswordField'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useToast } from '../toast/context'
import { failure } from '../toast/failure'
import styles from '../components/Form.module.css'

const EMPTY: SignupData = { name: '', username: '', email: '', password: '' }

export function SignupPage() {
  useDocumentTitle('Criar conta')
  const { state, signup } = useAuth()
  const location = useLocation()
  const options = useAuthOptions()
  const toast = useToast()
  const [form, setForm] = useState<SignupData>(EMPTY)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  if (state.status === 'authenticated') {
    const continueTo = pendingLogin(location.search)
    if (continueTo) return <ContinueLogin to={continueTo} />
    return <Navigate to={redirectTarget(location.state)} replace />
  }

  const change = (field: keyof SignupData) => (event: ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [field]: event.target.value }))

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setPending(true)
    try {
      await toast.action(signup(form), {
        loading: 'Criando conta…',
        success: { message: 'Conta criada.', description: 'Boas-vindas à Central.' },
        error: failure('Não foi possível criar a conta.'),
      })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível criar a conta. Tente de novo.')
      setPending(false)
    }
  }

  const backToLogin = (
    <div className={styles.switchAccount}>
      <p>Já tem uma conta?</p>
      <Link
        to={{ pathname: '/login', search: location.search }}
        state={location.state}
        className={styles.secondary}
      >
        Entrar
      </Link>
    </div>
  )

  if (options && !options.signupEnabled) {
    return (
      <div className={styles.form}>
        <div className={styles.heading}>
          <h2 className={styles.title}>Criar conta</h2>
        </div>
        <p className={styles.notice}>
          O cadastro está fechado nesta Central. Peça uma conta a um administrador.
        </p>
        {backToLogin}
      </div>
    )
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <div className={styles.heading}>
        <h2 className={styles.title}>Criar conta</h2>
        <p className={styles.subtitle}>
          A conta começa sem sistemas: um administrador libera os que você vai usar.
        </p>
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <div className={styles.field}>
        <label htmlFor="signup-name">Nome</label>
        <input
          id="signup-name"
          className={styles.input}
          type="text"
          autoComplete="name"
          required
          minLength={2}
          maxLength={120}
          autoFocus
          value={form.name}
          onChange={change('name')}
        />
      </div>

      <div className={styles.field}>
        <label htmlFor="signup-username">Usuário</label>
        <input
          id="signup-username"
          className={styles.input}
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          minLength={3}
          maxLength={50}
          aria-describedby="signup-username-hint"
          value={form.username}
          onChange={change('username')}
        />
        <p id="signup-username-hint" className={styles.hint}>
          Letras, números, ponto, hífen ou sublinhado. Você entra com ele ou com o e-mail.
        </p>
      </div>

      <div className={styles.field}>
        <label htmlFor="signup-email">E-mail</label>
        <input
          id="signup-email"
          className={styles.input}
          type="email"
          autoComplete="email"
          spellCheck={false}
          required
          maxLength={255}
          value={form.email}
          onChange={change('email')}
        />
      </div>

      <PasswordField
        id="signup-password"
        label="Senha"
        autoComplete="new-password"
        minLength={8}
        hint="Pelo menos 8 caracteres, com letras e números."
        value={form.password}
        onChange={(password) => setForm((current) => ({ ...current, password }))}
      />

      <button type="submit" className={styles.submit} disabled={pending || !options}>
        {pending ? 'Criando conta…' : 'Criar conta'}
      </button>

      {backToLogin}
    </form>
  )
}
