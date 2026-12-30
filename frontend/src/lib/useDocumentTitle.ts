import { useEffect } from 'react'
import { APP_NAME } from './appName'

/** Título da aba do navegador: "Usuários | Central dos Seus Apps", ou só o nome. */
export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} | ${APP_NAME}` : APP_NAME
  }, [title])
}
