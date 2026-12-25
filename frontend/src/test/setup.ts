import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  // Sem `globals` no Vitest, a Testing Library não desmonta sozinha entre os testes.
  cleanup()
  // Token e tema ficam no localStorage: nenhum teste herda os do anterior.
  localStorage.clear()
})
