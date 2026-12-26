import { useEffect } from 'react'
import { leaveFor } from '../lib/leave'
import styles from '../components/Form.module.css'

/** Já entrou: devolve a pessoa ao sistema que pediu o login. */
export function ContinueLogin({ to }: { to: string }) {
  useEffect(() => leaveFor(to), [to])
  return (
    <p className={styles.passing} role="status">
      Abrindo o sistema…
    </p>
  )
}
