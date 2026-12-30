import { APP_NAME } from '../lib/appName'
import styles from './Wordmark.module.css'

interface WordmarkProps {
  size?: 'small' | 'large'
  as?: 'span' | 'h1'
}

/** A marca, em duas linhas: Archivo no eixo de largura máximo. */
export function Wordmark({ size = 'small', as: Tag = 'span' }: WordmarkProps) {
  return <Tag className={`${styles.wordmark} ${styles[size]}`}>{APP_NAME}</Tag>
}
