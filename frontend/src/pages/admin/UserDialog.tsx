import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ApiError, usersApi } from '../../api/client'
import type { AdminUser, System, UserRole } from '../../api/types'
import { Dialog } from '../../components/Dialog'
import { PasswordField } from '../../components/PasswordField'
import { safeHost } from '../../lib/format'
import { useToast } from '../../toast/context'
import { failure } from '../../toast/failure'
import form from '../../components/Form.module.css'
import styles from './Admin.module.css'

interface UserDialogProps {
  /** `null` cria um usuário novo. */
  user: AdminUser | null
  systems: System[]
  currentUserId: string
  onClose: () => void
  onSaved: (user: AdminUser) => void
  onDeleted: (user: AdminUser) => void
}

interface UserForm {
  name: string
  username: string
  email: string
  password: string
  role: UserRole
  isActive: boolean
  systemIds: string[]
}

function initialForm(user: AdminUser | null): UserForm {
  return {
    name: user?.name ?? '',
    username: user?.username ?? '',
    email: user?.email ?? '',
    password: '',
    role: user?.role ?? 'user',
    isActive: user?.isActive ?? true,
    systemIds: user?.systems.map((system) => system.id) ?? [],
  }
}

export function UserDialog({ user, systems, currentUserId, onClose, onSaved, onDeleted }: UserDialogProps) {
  const isNew = user === null
  // A API não deixa o admin rebaixar, desativar nem excluir a própria conta.
  const isSelf = user?.id === currentUserId
  const [values, setValues] = useState<UserForm>(() => initialForm(user))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const toast = useToast()

  const set = <K extends keyof UserForm>(field: K, value: UserForm[K]) =>
    setValues((current) => ({ ...current, [field]: value }))

  const toggleSystem = (id: string, on: boolean) =>
    set('systemIds', on ? [...values.systemIds, id] : values.systemIds.filter((current) => current !== id))

  function fail(err: unknown, fallback: string) {
    setError(err instanceof ApiError ? err.message : fallback)
    setBusy(false)
  }

  async function save(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault()
    setError(null)
    setBusy(true)
    const username = values.username.trim()

    async function persist(): Promise<AdminUser> {
      if (isNew) {
        return usersApi.create({
          name: values.name,
          username: username || undefined,
          email: values.email,
          password: values.password,
          role: values.role,
          isActive: values.isActive,
          systemIds: values.systemIds,
        })
      }
      // Envia o formulário inteiro: repetir depois de uma falha é seguro.
      await usersApi.update(user.id, {
        name: values.name,
        username: username || null,
        email: values.email,
        role: values.role,
        isActive: values.isActive,
        ...(values.password && { password: values.password }),
      })
      return usersApi.setSystems(user.id, values.systemIds)
    }

    try {
      const saved = await toast.action(persist(), {
        loading: isNew ? 'Criando usuário…' : 'Salvando alterações…',
        success: (done) => (isNew ? `Usuário “${done.name}” criado.` : `Alterações em “${done.name}” salvas.`),
        error: failure(isNew ? 'Não foi possível criar o usuário.' : 'Não foi possível salvar as alterações.'),
      })
      onSaved(saved)
      close()
    } catch (err) {
      fail(err, 'Não foi possível salvar. Tente de novo.')
    }
  }

  async function remove(close: () => void) {
    if (!user) return
    setError(null)
    setBusy(true)
    try {
      await toast.action(usersApi.remove(user.id), {
        loading: `Excluindo “${user.name}”…`,
        success: `Usuário “${user.name}” excluído.`,
        error: failure('Não foi possível excluir o usuário.'),
      })
      onDeleted(user)
      close()
    } catch (err) {
      setConfirmingDelete(false)
      fail(err, 'Não foi possível excluir. Tente de novo.')
    }
  }

  const granted = values.systemIds.length

  return (
    <Dialog title={isNew ? 'Novo usuário' : `Editar ${user.name}`} onClose={onClose}>
      {(close) => (
        <form className={styles.dialogForm} onSubmit={(event) => void save(event, close)}>
          <div className={styles.dialogBody}>
            {error && (
              <p className={form.error} role="alert">
                {error}
              </p>
            )}

            <div className={styles.grid2}>
              <div className={form.field}>
                <label htmlFor="user-name">Nome</label>
                <input
                  id="user-name"
                  className={form.input}
                  type="text"
                  autoComplete="off"
                  required
                  minLength={2}
                  maxLength={120}
                  data-autofocus
                  value={values.name}
                  onChange={(event) => set('name', event.target.value)}
                />
              </div>

              <div className={form.field}>
                <label htmlFor="user-username">Usuário (opcional)</label>
                <input
                  id="user-username"
                  className={form.input}
                  type="text"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  minLength={3}
                  maxLength={50}
                  aria-describedby="user-username-hint"
                  value={values.username}
                  onChange={(event) => set('username', event.target.value)}
                />
                <p id="user-username-hint" className={form.hint}>
                  Sem ele, a pessoa entra só com o e-mail.
                </p>
              </div>

              <div className={form.field}>
                <label htmlFor="user-email">E-mail</label>
                <input
                  id="user-email"
                  className={form.input}
                  type="email"
                  autoComplete="off"
                  spellCheck={false}
                  required
                  maxLength={255}
                  value={values.email}
                  onChange={(event) => set('email', event.target.value)}
                />
              </div>

              <PasswordField
                id="user-password"
                label={isNew ? 'Senha' : 'Nova senha'}
                autoComplete="new-password"
                required={isNew}
                minLength={8}
                hint={
                  isNew
                    ? 'Pelo menos 8 caracteres, com letras e números.'
                    : 'Deixe em branco para manter a senha atual.'
                }
                value={values.password}
                onChange={(password) => set('password', password)}
              />
            </div>

            {isSelf && (
              <p className={styles.selfNote}>
                Esta é a sua conta: o perfil, o status e a exclusão ficam travados para você não perder o
                acesso à administração.
              </p>
            )}

            <fieldset className={styles.fieldset} disabled={isSelf}>
              <legend className={styles.legend}>Perfil</legend>
              <div className={styles.options}>
                <label className={styles.option}>
                  <input
                    type="radio"
                    name="role"
                    checked={values.role === 'user'}
                    onChange={() => set('role', 'user')}
                  />
                  <span className={styles.optionText}>
                    <strong>Usuário comum</strong>
                    <span className={styles.hint}>Vê só os sistemas liberados abaixo.</span>
                  </span>
                </label>
                <label className={styles.option}>
                  <input
                    type="radio"
                    name="role"
                    checked={values.role === 'admin'}
                    onChange={() => set('role', 'admin')}
                  />
                  <span className={styles.optionText}>
                    <strong>Administrador</strong>
                    <span className={styles.hint}>Vê todos os sistemas e administra a Central.</span>
                  </span>
                </label>
              </div>
            </fieldset>

            <label className={styles.check}>
              <input
                type="checkbox"
                checked={values.isActive}
                disabled={isSelf}
                onChange={(event) => set('isActive', event.target.checked)}
              />
              <span className={styles.optionText}>
                <strong>Conta ativa</strong>
                <span className={styles.hint}>Contas inativas não conseguem entrar.</span>
              </span>
            </label>

            <fieldset className={styles.fieldset}>
              <legend className={styles.legend}>Acesso aos sistemas</legend>
              {values.role === 'admin' ? (
                <p className={styles.hint}>
                  Administradores veem todos os sistemas ativos, sem precisar liberar um a um.
                </p>
              ) : systems.length === 0 ? (
                <p className={styles.hint}>
                  Nenhum sistema cadastrado ainda.{' '}
                  <Link to="/admin/sistemas" className={styles.link}>
                    Cadastre o primeiro em Sistemas.
                  </Link>
                </p>
              ) : (
                <>
                  <p className={`${styles.hint} ${styles.portsHint}`}>
                    {granted === 0
                      ? 'Nenhum liberado. Ligue os sistemas que esta conta pode abrir.'
                      : `${granted} de ${systems.length} liberados. Ligue ou desligue cada porta.`}
                  </p>
                  <ul className={styles.ports}>
                    {systems.map((system) => (
                      <li key={system.id} className={styles.portCell}>
                        <label className={styles.port}>
                          <input
                            type="checkbox"
                            className={styles.portInput}
                            checked={values.systemIds.includes(system.id)}
                            onChange={(event) => toggleSystem(system.id, event.target.checked)}
                          />
                          <span className={styles.portSocket} aria-hidden="true" />
                          <span className={styles.portText}>
                            <span className={styles.portName}>{system.name}</span>
                            <span className={styles.portHost}>
                              {safeHost(system.url) ?? system.url}
                              {!system.isActive && ' (inativo)'}
                            </span>
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </fieldset>
          </div>

          <div className={styles.dialogFooter}>
            {confirmingDelete && user ? (
              <>
                <p className={styles.confirm} role="alert">
                  Excluir <strong>{user.name}</strong>? Os acessos desta conta também somem. Não dá para
                  desfazer.
                </p>
                <div className={styles.footerEnd}>
                  <button
                    type="button"
                    className={`${styles.button} ${styles.secondary}`}
                    disabled={busy}
                    onClick={() => setConfirmingDelete(false)}
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    className={`${styles.button} ${styles.danger}`}
                    disabled={busy}
                    onClick={() => void remove(close)}
                  >
                    {busy ? 'Excluindo…' : 'Excluir usuário'}
                  </button>
                </div>
              </>
            ) : (
              <>
                {!isNew && !isSelf && (
                  <button
                    type="button"
                    className={`${styles.button} ${styles.dangerQuiet}`}
                    disabled={busy}
                    onClick={() => setConfirmingDelete(true)}
                  >
                    Excluir usuário
                  </button>
                )}
                <div className={styles.footerEnd}>
                  <button type="button" className={`${styles.button} ${styles.secondary}`} onClick={close}>
                    Cancelar
                  </button>
                  <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={busy}>
                    {busy ? 'Salvando…' : isNew ? 'Criar usuário' : 'Salvar alterações'}
                  </button>
                </div>
              </>
            )}
          </div>
        </form>
      )}
    </Dialog>
  )
}
