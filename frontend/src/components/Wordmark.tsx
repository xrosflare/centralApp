import styles from './Wordmark.module.css'

interface WordmarkProps {
  size?: 'small' | 'large'
  as?: 'span' | 'h1'
}

/** A marca "Central": Archivo no eixo de largura máximo. */
export function Wordmark({ size = 'small', as: Tag = 'span' }: WordmarkProps) {
  return <Tag className={`${styles.wordmark} ${styles[size]}`}>Central</Tag>
}
