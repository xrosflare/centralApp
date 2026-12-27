import { useState, type FormEvent } from 'react'
import { ApiError, systemsApi } from '../../api/client'
import type { AdminSystem, System, SystemInput } from '../../api/types'
import { Dialog } from '../../components/Dialog'
import { SystemPort } from '../../components/SystemPort'
import { plural, safeHost } from '../../lib/format'
import { useToast } from '../../toast/context'
import { failure } from '../../toast/failure'
import form from '../../components/Form.module.css'
import { Lamp } from './Lamp'
import styles from './Admin.module.css'

interface SystemDialogProps {
  /** `null` cria um sistema novo. */
  system: AdminSystem | null
  /** Quantos usuários têm acesso liberado (para avisar antes de excluir). */
  accessCount: number
  onClose: () => void
  onSaved: (system: AdminSystem) => void
  onDeleted: (system: AdminSystem) => void
  /** Abre o login único do sistema, no lugar deste diálogo. */
  onIntegration: (system: AdminSystem) => void
}

interface SystemForm {
  name: string
  url: string
  description: string
  iconUrl: string
  isActive: boolean
}

/** A API só aceita http/https; o navegador já avisa antes de enviar. */
const HTTP_URL = 'https?://.+'

function toInput(values: SystemForm): SystemInput {
  return {
    name: values.name,
    url: values.url.trim(),
    description: values.description.trim() || null,
    iconUrl: values.iconUrl.trim() || null,
    isActive: values.isActive,
  }
}

function toForm(system: System | null): SystemForm {
  return {
    name: system?.name ?? '',
    url: system?.url ?? '',
    description: system?.description ?? '',
    iconUrl: system?.iconUrl ?? '',
    isActive: system?.isActive ?? true,
  }
}

export function SystemDialog({
  system,
  accessCount,
  onClose,
  onSaved,
  onDeleted,
  onIntegration,
}: SystemDialogProps) {
  const isNew = system === null
  const [values, setValues] = useState<SystemForm>(() => toForm(system))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const toast = useToast()

  const set = <K extends keyof SystemForm>(field: K, value: SystemForm[K]) =>
    setValues((current) => ({ ...current, [field]: value }))

  function fail(err: unknown, fallback: string) {
    setError(err instanceof ApiError ? err.message : fallback)
    setBusy(false)
  }

  async function save(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const input = toInput(values)
      const saved = await toast.action(isNew ? systemsApi.create(input) : systemsApi.update(system.id, input), {
        loading: isNew ? 'Criando sistema…' : 'Salvando alterações…',
        success: (done) => (isNew ? `Sistema “${done.name}” criado.` : `Alterações em “${done.name}” salvas.`),
        error: failure(isNew ? 'Não foi possível criar o sistema.' : 'Não foi possível salvar as alterações.'),
      })
      onSaved(saved)
      close()
    } catch (err) {
      fail(err, 'Não foi possível salvar. Tente de novo.')
    }
  }

  async function remove(close: () => void) {
    if (!system) return
    setError(null)
    setBusy(true)
    try {
      await toast.action(systemsApi.remove(system.id), {
        loading: `Excluindo “${system.name}”…`,
        success: `Sistema “${system.name}” excluído.`,
        error: failure('Não foi possível excluir o sistema.'),
      })
      onDeleted(system)
      close()
    } catch (err) {
      setConfirmingDelete(false)
      fail(err, 'Não foi possível excluir. Tente de novo.')
    }
  }

  const saved = toForm(system)
  const unsaved = (Object.keys(saved) as (keyof SystemForm)[]).some((field) => saved[field] !== values[field])

  const input = toInput(values)
  const preview: System | null = safeHost(input.url)
    ? { ...input, id: 'previa', name: input.name.trim() || 'Nome do sistema', createdAt: '', updatedAt: '' }
    : null

  return (
    <Dialog title={isNew ? 'Novo sistema' : `Editar ${system.name}`} onClose={onClose}>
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
                <label htmlFor="system-name">Nome</label>
                <input
                  id="system-name"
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
                <label htmlFor="system-url">Endereço</label>
                <input
                  id="system-url"
                  className={form.input}
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  required
                  maxLength={2048}
                  pattern={HTTP_URL}
                  title="Comece com http:// ou https://"
                  placeholder="https://"
                  value={values.url}
                  onChange={(event) => set('url', event.target.value)}
                />
              </div>
            </div>

            <div className={form.field}>
              <label htmlFor="system-description">Descrição (opcional)</label>
              <textarea
                id="system-description"
                className={`${form.input} ${form.textarea}`}
                maxLength={1000}
                rows={3}
                aria-describedby="system-description-hint"
                value={values.description}
                onChange={(event) => set('description', event.target.value)}
              />
              <p id="system-description-hint" className={form.hint}>
                Uma frase sobre o que o sistema faz. Na tela inicial aparecem até duas linhas.
              </p>
            </div>

            <div className={form.field}>
              <label htmlFor="system-icon">Ícone (opcional)</label>
              <input
                id="system-icon"
                className={form.input}
                type="url"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                maxLength={2048}
                pattern={HTTP_URL}
                title="Comece com http:// ou https://"
                placeholder="https://"
                aria-describedby="system-icon-hint"
                value={values.iconUrl}
                onChange={(event) => set('iconUrl', event.target.value)}
              />
              <p id="system-icon-hint" className={form.hint}>
                Endereço de uma imagem quadrada. Sem ícone, aparecem as iniciais do nome.
              </p>
            </div>

            <label className={styles.check}>
              <input
                type="checkbox"
                checked={values.isActive}
                onChange={(event) => set('isActive', event.target.checked)}
              />
              <span className={styles.optionText}>
                <strong>Sistema ativo</strong>
                <span className={styles.hint}>
                  Inativo, some da tela inicial de todos; os acessos liberados ficam guardados.
                </span>
              </span>
            </label>

            {system && (
              <div className={form.field}>
                <span className={styles.legend}>Login único</span>
                <div className={styles.integrationRow}>
                  <Lamp on={system.integration !== null}>
                    {system.integration ? 'Entra com a conta da Central' : 'O sistema tem login próprio'}
                  </Lamp>
                  <button
                    type="button"
                    className={`${styles.button} ${styles.secondary} ${styles.small}`}
                    disabled={busy || unsaved}
                    aria-describedby={unsaved ? 'system-integration-hint' : undefined}
                    onClick={() => {
                      // Fecha antes de abrir o outro: o foco volta ao botão da lista.
                      close()
                      onIntegration(system)
                    }}
                  >
                    {system.integration ? 'Configurar login único' : 'Ligar login único'}
                  </button>
                </div>
                {unsaved && (
                  <p id="system-integration-hint" className={styles.hint}>
                    Salve as alterações antes de mexer no login único.
                  </p>
                )}
              </div>
            )}

            <div className={form.field}>
              <span className={styles.legend}>Prévia na tela inicial</span>
              {preview ? (
                <ul className={styles.preview}>
                  <SystemPort system={preview} />
                </ul>
              ) : (
                <p className={styles.hint}>
                  A prévia aparece quando o endereço estiver completo, com http:// ou https://.
                </p>
              )}
            </div>
          </div>

          <div className={styles.dialogFooter}>
            {confirmingDelete && system ? (
              <>
                <p className={styles.confirm} role="alert">
                  Excluir <strong>{system.name}</strong>?{' '}
                  {accessCount > 0 && `${plural(accessCount, 'usuário perde', 'usuários perdem')} o acesso. `}
                  Não dá para desfazer.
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
                    {busy ? 'Excluindo…' : 'Excluir sistema'}
                  </button>
                </div>
              </>
            ) : (
              <>
                {!isNew && (
                  <button
                    type="button"
                    className={`${styles.button} ${styles.dangerQuiet}`}
                    disabled={busy}
                    onClick={() => setConfirmingDelete(true)}
                  >
                    Excluir sistema
                  </button>
                )}
                <div className={styles.footerEnd}>
                  <button type="button" className={`${styles.button} ${styles.secondary}`} onClick={close}>
                    Cancelar
                  </button>
                  <button type="submit" className={`${styles.button} ${styles.primary}`} disabled={busy}>
                    {busy ? 'Salvando…' : isNew ? 'Criar sistema' : 'Salvar alterações'}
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
