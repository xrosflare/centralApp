/** Aceita apenas caminhos internos, para não virar um redirecionamento aberto. */
function safeRedirect(value: unknown): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : '/'
}

/** Para onde ir depois de entrar: a página que pediu o login, ou a inicial. */
export function redirectTarget(locationState: unknown): string {
  return safeRedirect((locationState as { from?: unknown } | null)?.from)
}
