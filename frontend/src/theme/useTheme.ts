import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

/** A chave e a regra se repetem no script do index.html, que aplica o tema antes da 1ª pintura. */
const STORAGE_KEY = 'central.theme'
/** Cor da barra do navegador no celular: a mesma da carcaça (--chrome). */
const BROWSER_BAR: Record<Theme, string> = { light: '#13233A', dark: '#08101B' }

const systemDark = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

function savedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

function preferredTheme(): Theme {
  return savedTheme() ?? (systemDark.matches ? 'dark' : 'light')
}

function readTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BROWSER_BAR[theme])
  listeners.forEach((listener) => listener())
}

if (!document.documentElement.dataset.theme) applyTheme(preferredTheme())

// Sem escolha salva, acompanha a mudança de tema do sistema operacional.
systemDark.addEventListener('change', () => {
  if (!savedTheme()) applyTheme(preferredTheme())
})

// Trocou o tema em outra aba: aplica aqui também.
window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY) applyTheme(preferredTheme())
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Salva a escolha (vale nas próximas visitas) e aplica na hora. */
export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Armazenamento bloqueado (modo privado): o tema vale só até fechar a aba.
  }
  applyTheme(theme)
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, readTheme)
}
