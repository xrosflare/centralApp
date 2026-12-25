/** Host de uma URL http/https; `null` para qualquer outro esquema (ex.: javascript:). */
export function safeHost(url: string): string | null {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.host : null
  } catch {
    return null
  }
}

/** Duas letras para o soquete de um sistema sem ícone ("Recursos Humanos" → "RH"). */
export function initials(name: string): string {
  // Só letras e números contam: "Contabilidade (teste)" → "CT", não "C(".
  const words = name
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter(Boolean)
  const significant = words.filter((word, index) => index === 0 || word.length > 2)
  if (significant.length >= 2) return (significant[0][0] + significant[1][0]).toUpperCase()
  return (words[0] ?? '').slice(0, 2).replace(/^./, (letter) => letter.toUpperCase())
}

/** Texto para busca: sem acentos e em minúsculas. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

/** "1 usuário", "3 usuários". */
export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}
