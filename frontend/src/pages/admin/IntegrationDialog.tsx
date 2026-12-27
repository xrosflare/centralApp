import { useState, type FormEvent } from 'react'
import { ApiError, systemsApi } from '../../api/client'
import type { AdminSystem, IntegrationInput, IntegrationResult, SystemCredentials } from '../../api/types'
import { Dialog } from '../../components/Dialog'
import { useToast } from '../../toast/context'
import { failure } from '../../toast/failure'
import { envSnippet, suggestedAddresses, toLines } from './integration'
import { Lamp } from './Lamp'
import form from '../../components/Form.module.css'
import styles from './Admin.module.css'

interface IntegrationDialogProps {
  system: AdminSystem
  onClose: () => void
  onSaved: (system: AdminSystem) => void
}

type Step = 'form' | 'renew' | 'disconnect'

/**
 * Login único de um sistema: liga, muda os endereços, troca o segredo e desliga.
 * O segredo só existe na resposta que o criou; por isso as credenciais tomam o
 * diálogo até a pessoa dizer que já copiou.
 */
export function IntegrationDialog({ system, onClose, onSaved }: IntegrationDialogProps) {
  const toast = useToast()
  const [integration, setIntegration] = useState(system.integration)
  const [values, setValues] = useState(() => {
    const addresses = system.integration ?? suggestedAddresses(system.url)
    return {
      redirectUris: addresses.redirectUris.join('\n'),
      postLogoutRedirectUris: addresses.postLogoutRedirectUris.join('\n'),
      backchannelLogoutUri: addresses.backchannelLogoutUri,
    }
  })
  const [credentials, setCredentials] = useState<SystemCredentials | null>(null)
  const [step, setStep] = useState<Step>('form')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const set = (field: keyof typeof values, value: string) =>
    setValues((current) => ({ ...current, [field]: value }))

  /** Passos comuns das quatro ações: trava os botões e mostra o erro no diálogo. */
  async function run(action: () => Promise<void>) {
    setError(null)
    setBusy(true)
    try {
      await action()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível concluir. Tente de novo.')
    }
    setStep('form')
    setBusy(false)
  }

  function apply(result: IntegrationResult) {
    setIntegration(result.system.integration)
    setCredentials(result.credentials)
    onSaved(result.system)
  }

  function save(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault()
    const input: IntegrationInput = {
      redirectUris: toLines(values.redirectUris),
      postLogoutRedirectUris: toLines(values.postLogoutRedirectUris),
      backchannelLogoutUri: values.backchannelLogoutUri.trim(),
    }
    void run(async () => {
      const result = await toast.action(
        systemsApi.setIntegration(system.id, input),
        integration
          ? {
              loading: 'Salvando endereços…',
              success: `Endereços de “${system.name}” salvos.`,
              error: failure('Não foi possível salvar os endereços.'),
            }
          : {
              loading: 'Ligando o login único…',
              success: { message: `Login único ligado em “${system.name}”.`, description: 'Copie as credenciais.' },
              error: failure('Não foi possível ligar o login único.'),
            },
      )
      apply(result)
      if (!result.credentials) close()
    })
  }

  const renew = () =>
    run(async () =>
      apply(
        await toast.action(systemsApi.renewSecret(system.id), {
          loading: 'Gerando novo segredo…',
          success: { message: 'Novo segredo gerado.', description: 'Copie as credenciais.' },
          error: failure('Não foi possível gerar o segredo.'),
        }),
      ),
    )

  const disconnect = (close: () => void) =>
    run(async () => {
      onSaved(
        await toast.action(systemsApi.removeIntegration(system.id), {
          loading: 'Desligando o login único…',
          success: `Login único desligado em “${system.name}”.`,
          error: failure('Não foi possível desligar o login único.'),
        }),
      )
      close()
    })

  return (
    <Dialog title={`Login único: ${system.name}`} onClose={onClose}>
      {(close) =>
        credentials ? (
          <CredentialsStep credentials={credentials} onDone={close} />
        ) : (
          <form className={styles.dialogForm} onSubmit={(event) => save(event, close)}>
            <div className={styles.dialogBody}>
              {error && (
                <p className={form.error} role="alert">
                  {error}
                </p>
              )}

              <div className={styles.integrationIntro}>
                <Lamp on={integration !== null}>{integration ? 'Ligado' : 'Desligado'}</Lamp>
                <p className={styles.hint}>
                  {integration
                    ? 'O sistema usa a conta da Central. Só entra quem estiver liberado.'
                    : 'Ligado, o sistema deixa de ter senha própria: entra quem tem conta na Central e está liberado, e sair de um lugar sai de todos.'}
                </p>
              </div>

              {integration && (
                <div className={form.field}>
                  <span className={styles.legend}>Identificação do sistema</span>
                  <code className={styles.code}>{integration.clientId}</code>
                </div>
              )}

              <AddressList
                id="integration-redirect"
                label="Retorno do login"
                hint="Para onde a Central devolve a pessoa depois de entrar. Um endereço por linha."
                required
                value={values.redirectUris}
                onChange={(value) => set('redirectUris', value)}
              />
              <AddressList
                id="integration-post-logout"
                label="Retorno da saída"
                hint="Para onde a Central devolve a pessoa depois de sair. Um endereço por linha."
                value={values.postLogoutRedirectUris}
                onChange={(value) => set('postLogoutRedirectUris', value)}
              />

              <div className={form.field}>
                <label htmlFor="integration-backchannel">Aviso de saída</label>
                <input
                  id="integration-backchannel"
                  className={form.input}
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  required
                  maxLength={2048}
                  aria-describedby="integration-backchannel-hint"
                  value={values.backchannelLogoutUri}
                  onChange={(event) => set('backchannelLogoutUri', event.target.value)}
                />
                <p id="integration-backchannel-hint" className={form.hint}>
                  A Central chama este endereço quando alguém sai ou perde o acesso, e o sistema encerra a
                  sessão na hora.
                </p>
              </div>

              {integration && step === 'form' && (
                <div className={styles.integrationActions}>
                  <button
                    type="button"
                    className={`${styles.button} ${styles.secondary} ${styles.small}`}
                    disabled={busy}
                    onClick={() => setStep('renew')}
                  >
                    Gerar novo segredo
                  </button>
                  <button
                    type="button"
                    className={`${styles.button} ${styles.dangerQuiet} ${styles.small}`}
                    disabled={busy}
                    onClick={() => setStep('disconnect')}
                  >
                    Desligar login único
                  </button>
                </div>
              )}
            </div>

            <div className={styles.dialogFooter}>
              {step === 'form' && (
                <div className={styles.footerEnd}>
                  <button type="button" className={`${styles.button} ${styles.secondary}`} onClick={close}>
                    Cancelar
                  </button>
                  <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={busy}>
                    {integration
                      ? busy
                        ? 'Salvando…'
                        : 'Salvar endereços'
                      : busy
                        ? 'Ligando…'
                        : 'Ligar login único'}
                  </button>
                </div>
              )}

              {step === 'renew' && (
                <Confirmation
                  question="O segredo atual deixa de valer na hora: ninguém entra no sistema até você pôr o novo nele."
                  action="Gerar novo segredo"
                  pending="Gerando…"
                  busy={busy}
                  onBack={() => setStep('form')}
                  onConfirm={() => void renew()}
                />
              )}
              {step === 'disconnect' && (
                <Confirmation
                  question="Quem está no sistema sai agora, e ninguém entra nele pela Central. O atalho no portal continua."
                  action="Desligar login único"
                  pending="Desligando…"
                  danger
                  busy={busy}
                  onBack={() => setStep('form')}
                  onConfirm={() => void disconnect(close)}
                />
              )}
            </div>
          </form>
        )
      }
    </Dialog>
  )
}

interface AddressListProps {
  id: string
  label: string
  hint: string
  required?: boolean
  value: string
  onChange: (value: string) => void
}

function AddressList({ id, label, hint, required, value, onChange }: AddressListProps) {
  return (
    <div className={form.field}>
      <label htmlFor={id}>{label}</label>
      <textarea
        id={id}
        className={`${form.input} ${form.textarea} ${styles.addresses}`}
        rows={2}
        wrap="off"
        inputMode="url"
        autoComplete="off"
        spellCheck={false}
        required={required}
        aria-describedby={`${id}-hint`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <p id={`${id}-hint`} className={form.hint}>
        {hint}
      </p>
    </div>
  )
}

interface ConfirmationProps {
  question: string
  action: string
  pending: string
  danger?: boolean
  busy: boolean
  onBack: () => void
  onConfirm: () => void
}

function Confirmation({ question, action, pending, danger, busy, onBack, onConfirm }: ConfirmationProps) {
  return (
    <>
      <p className={styles.confirm} role="alert">
        {question}
      </p>
      <div className={styles.footerEnd}>
        <button
          type="button"
          className={`${styles.button} ${styles.secondary}`}
          disabled={busy}
          onClick={onBack}
        >
          Voltar
        </button>
        <button
          type="button"
          className={`${styles.button} ${danger ? styles.danger : styles.primary}`}
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? pending : action}
        </button>
      </div>
    </>
  )
}

function CredentialsStep({ credentials, onDone }: { credentials: SystemCredentials; onDone: () => void }) {
  const toast = useToast()
  const snippet = envSnippet(credentials)

  async function copy() {
    try {
      await navigator.clipboard.writeText(snippet)
      toast.success('Credenciais copiadas.')
    } catch {
      toast.error('Não foi possível copiar.', { description: 'Selecione o texto e copie pelo teclado.' })
    }
  }

  return (
    <>
      <div className={styles.dialogBody}>
        <p className={styles.attention} role="status">
          O segredo só aparece agora: a Central guarda apenas um resumo dele. Se perder, gere outro.
        </p>
        <div className={form.field}>
          <span id="credentials-label" className={styles.legend}>
            Cole no arquivo .env do sistema
          </span>
          <pre className={styles.code} tabIndex={0} role="group" aria-labelledby="credentials-label">
            {snippet}
          </pre>
        </div>
      </div>
      <div className={styles.dialogFooter}>
        <div className={styles.footerEnd}>
          <button type="button" className={`${styles.button} ${styles.secondary}`} onClick={onDone}>
            Já copiei, fechar
          </button>
          <button type="button" className={`${styles.button} ${styles.primary}`} onClick={() => void copy()}>
            Copiar
          </button>
        </div>
      </div>
    </>
  )
}
