import { Link, useLocation } from 'react-router'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import styles from '../components/Form.module.css'

const SETUP = 'O cadastro do sistema na Central não bate com o que ele enviou. Avise um administrador.'
const RETRY = 'Volte ao sistema e entre de novo.'

/** O que cada erro do login único significa para quem está tentando entrar. */
const REASONS: Record<string, string> = {
  invalid_client: 'A Central não reconhece este sistema: ele foi desativado ou não usa mais o login da Central.',
  unauthorized_client: SETUP,
  invalid_redirect_uri: SETUP,
  unsupported_response_type: SETUP,
  invalid_scope: SETUP,
  access_denied: 'O acesso a este sistema foi recusado. Peça a um administrador para conferir a sua liberação.',
  invalid_request: `O pedido de login chegou incompleto ou já venceu. ${RETRY}`,
  server_error: `A Central não conseguiu concluir o login. ${RETRY}`,
  temporarily_unavailable: `A Central está ocupada no momento. ${RETRY}`,
}

/** O login pedido por um sistema parou num erro que não dá para devolver a ele. */
export function LoginProblemPage() {
  useDocumentTitle('Problema no login')
  const { search } = useLocation()
  const given = new URLSearchParams(search).get('codigo') ?? ''
  // O endereço pode vir de qualquer link: na tela só entra o que parece um código.
  const code = /^[a-z_]{1,40}$/.test(given) ? given : null
  const reason = (code && Object.hasOwn(REASONS, code) ? REASONS[code] : null) ?? `O login foi interrompido. ${RETRY}`

  return (
    <div className={styles.form}>
      <div className={styles.heading}>
        <h2 className={styles.title}>O login não foi concluído</h2>
      </div>
      <p className={styles.error} role="alert">
        {reason}
      </p>
      <Link to="/" className={styles.secondary}>
        Voltar para a Central
      </Link>
      {code && (
        <p className={styles.hint}>
          Código para o administrador: <code>{code}</code>
        </p>
      )}
    </div>
  )
}
