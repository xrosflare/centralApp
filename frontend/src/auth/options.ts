import { useEffect, useState } from 'react'
import { authApi } from '../api/client'
import type { AuthOptions } from '../api/types'

let cached: AuthOptions | null = null
let pending: Promise<AuthOptions> | null = null

/**
 * Uma busca por carregamento da página, compartilhada entre login e cadastro.
 * Se a API falhar, o cadastro fica oculto e a próxima tela tenta de novo.
 */
function loadAuthOptions(): Promise<AuthOptions> {
  pending ??= authApi.options().then(
    (options) => (cached = options),
    () => {
      pending = null
      return { signupEnabled: false }
    },
  )
  return pending
}

/** Opções públicas da autenticação; `null` enquanto carregam. */
export function useAuthOptions(): AuthOptions | null {
  const [options, setOptions] = useState<AuthOptions | null>(cached)

  useEffect(() => {
    let cancelled = false
    void loadAuthOptions().then((value) => {
      if (!cancelled) setOptions(value)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return options
}
