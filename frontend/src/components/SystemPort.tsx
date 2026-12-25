import type { System } from '../api/types'
import { safeHost } from '../lib/format'
import { SystemSocket } from './SystemSocket'
import styles from './SystemPort.module.css'

/** Uma "porta" do painel: abre o sistema em uma nova aba. */
export function SystemPort({ system }: { system: System }) {
  const host = safeHost(system.url)
  if (!host) return null

  return (
    <li className={styles.cell}>
      <a className={styles.port} href={system.url} target="_blank" rel="noopener noreferrer">
        {/* A key reinicia o fallback das iniciais quando o ícone muda (prévia na administração). */}
        <SystemSocket key={system.iconUrl ?? ''} name={system.name} iconUrl={system.iconUrl} />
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
    <li className={styles.cell} aria-hidden="true">
      <span className={styles.port}>
        <SystemSocket placeholder />
        <span className={styles.body}>
          <span className={styles.bar} />
          <span className={`${styles.bar} ${styles.barShort}`} />
        </span>
      </span>
    </li>
  )
}
