import { useEffect } from 'react'

/** Título da aba do navegador: "Usuários | Central", ou só "Central". */
export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} | Central` : 'Central'
  }, [title])
}
