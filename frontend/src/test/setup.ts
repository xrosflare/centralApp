import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// O jsdom conhece o <dialog> (e o atributo `open`), mas não implementa abrir e
// fechar. Este mínimo basta para as telas: o foco preso e o Esc do navegador
// de verdade ficam fora dos testes (veja aprendizado/frontend-jsdom-dialog.md).
if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement, returnValue?: string) {
    if (!this.open) return
    if (returnValue !== undefined) this.returnValue = returnValue
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
}

afterEach(() => {
  // Sem `globals` no Vitest, a Testing Library não desmonta sozinha entre os testes.
  cleanup()
  // O tema fica no localStorage: nenhum teste herda o do anterior.
  localStorage.clear()
})
