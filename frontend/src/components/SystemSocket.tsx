import { useState } from 'react'
import { initials, safeHost } from '../lib/format'
import styles from './SystemSocket.module.css'

interface SystemSocketProps {
  name?: string
  iconUrl?: string | null
  size?: 'sm' | 'md'
  /** Soquete vazio, para a lista que ainda carrega. */
  placeholder?: boolean
}

/** O soquete de um sistema: o ícone (só http/https) ou as iniciais do nome. */
export function SystemSocket({ name = '', iconUrl = null, size = 'md', placeholder = false }: SystemSocketProps) {
  const [iconFailed, setIconFailed] = useState(false)
  const showIcon = !placeholder && iconUrl && safeHost(iconUrl) && !iconFailed
  const classes = [styles.socket, styles[size], placeholder && styles.placeholder].filter(Boolean).join(' ')

  return (
    <span className={classes} aria-hidden="true">
      {showIcon ? <img src={iconUrl} alt="" onError={() => setIconFailed(true)} /> : !placeholder && initials(name)}
    </span>
  )
}
