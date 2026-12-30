import disc1024 from './collage/animation-disc-1024.webp'
import disc640 from './collage/animation-disc-640.webp'
import books1024 from './collage/book-spines-1024.webp'
import books640 from './collage/book-spines-640.webp'
import seats1024 from './collage/cinema-seats-1024.webp'
import seats640 from './collage/cinema-seats-640.webp'
import shoe1024 from './collage/running-shoe-1024.webp'
import shoe640 from './collage/running-shoe-640.webp'
import styles from './Collage.module.css'

/**
 * O que os apps da Central guardam. App novo entra aqui, com uma foto de uso livre e a
 * origem dela no README.
 */
const PHOTOS = [
  // Minha Coleção: filmes, animes e livros.
  { area: 'seats', small: seats640, large: seats1024 },
  { area: 'disc', small: disc640, large: disc1024 },
  { area: 'books', small: books640, large: books1024 },
  // Hábitos.
  { area: 'shoe', small: shoe640, large: shoe1024 },
]

/** Fundo do lado da marca: fotos que lembram os apps. */
export function Collage() {
  return (
    <div className={styles.collage} aria-hidden="true">
      {PHOTOS.map(({ area, small, large }) => (
        <div key={area} className={styles.photo} style={{ gridArea: area }}>
          <img src={large} srcSet={`${small} 640w, ${large} 1024w`} sizes="(max-width: 52rem) 60vw, 55vw" alt="" />
        </div>
      ))}
    </div>
  )
}
