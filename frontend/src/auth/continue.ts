/** O pedido de login de um sistema, guardado pela API (`/api/oidc/interaction/:uid`). */
const PENDING_LOGIN = /^\/api\/oidc\/interaction\/[\w-]+$/

/**
 * Uma aplicação pediu login e a Central parou no meio para a pessoa entrar:
 * `?continuar=` diz de onde seguir. Só o caminho dessa parada é aceito; qualquer
 * outro valor é ignorado, para o link não virar um redirecionamento aberto.
 */
export function pendingLogin(search: string): string | null {
  const target = new URLSearchParams(search).get('continuar')
  return target && PENDING_LOGIN.test(target) ? target : null
}
