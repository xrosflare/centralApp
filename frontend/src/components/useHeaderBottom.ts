import { useEffect } from 'react'

/** Variável CSS que os avisos usam para ficar logo abaixo do cabeçalho. */
export const HEADER_BOTTOM_VAR = '--header-bottom'

/**
 * Publica em `--header-bottom` onde o cabeçalho termina na tela. Ele quebra em
 * mais linhas em telas estreitas e sai de vista quando a página rola, então a
 * medida acompanha o tamanho e a rolagem. Sem cabeçalho, a variável some e os
 * avisos sobem para o topo.
 */
export function useHeaderBottom(element: HTMLElement | null) {
  useEffect(() => {
    if (!element) return
    const root = document.documentElement
    let frame = 0

    const update = () => {
      frame = 0
      const bottom = Math.max(0, Math.round(element.getBoundingClientRect().bottom))
      root.style.setProperty(HEADER_BOTTOM_VAR, `${bottom}px`)
    }
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }

    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null
    observer?.observe(element)

    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      observer?.disconnect()
      if (frame) window.cancelAnimationFrame(frame)
      root.style.removeProperty(HEADER_BOTTOM_VAR)
    }
  }, [element])
}
