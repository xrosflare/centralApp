import { useState } from 'react'
import type { System } from '../api/types'
import styles from './SystemPort.module.css'

/** Host de uma URL http/https; `null` para qualquer outro esquema (ex.: javascript:). */
function safeHost(url: string): string | null {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.host : null
  } catch {
    return null
  }
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter((word, index) => index === 0 || word.length > 2)
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase()
  return name.trim().slice(0, 2).replace(/^./, (letter) => letter.toUpperCase())
}

/** Uma "porta" do painel: abre o sistema em uma nova aba. */
export function SystemPort({ system }: { system: System }) {
  const [iconFailed, setIconFailed] = useState(false)
  const host = safeHost(system.url)
  if (!host) return null

  const showIcon = system.iconUrl && safeHost(system.iconUrl) && !iconFailed

  return (
    <li className={styles.cell}>
      <a className={styles.port} href={system.url} target="_blank" rel="noopener noreferrer">
        <span className={styles.socket} aria-hidden="true">
          {showIcon ? (
            <img src={system.iconUrl!} alt="" onError={() => setIconFailed(true)} />
          ) : (
            initials(system.name)
          )}
        </span>
        <span className={styles.lamp} aria-hidden="true" />

        <span className={styles.body}>
          <span className={styles.name}>{system.name}</span>
          {system.description && <span className={styles.description}>{system.description}</span>}
          <span className={styles.host}>{host}</span>
        </span>

        <svg className={styles.external} viewBox="0 0 16 16" aria-hidden="true">
          <path d="M6 3h7v7M13 3 4 12" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
        <span className="visually-hidden">(abre em nova aba)</span>
      </a>
    </li>
  )
}

/** Célula vazia exibida enquanto a lista carrega. */
export function SystemPortPlaceholder() {
  return (
    <li className={`${styles.cell} ${styles.placeholder}`} aria-hidden="true">
      <span className={styles.port}>
        <span className={styles.socket} />
        <span className={styles.body}>
          <span className={styles.bar} />
          <span className={`${styles.bar} ${styles.barShort}`} />
        </span>
      </span>
    </li>
  )
}
