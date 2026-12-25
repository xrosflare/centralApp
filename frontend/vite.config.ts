import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // 5173 é reservada para a Central (INTEGRACAO.md, "Portas e nomes"). Com a
    // porta ocupada, o Vite para com erro em vez de pular para a de outra aplicação.
    port: 5173,
    strictPort: true,
    // Em desenvolvimento, /api é encaminhado para o backend NestJS.
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  // Testes (Vitest): `npm test`. Regras de quando e como testar em TESTES.md.
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
    // Cada teste começa sem espiões nem globais trocados (ex.: fetch) do anterior.
    restoreMocks: true,
    unstubGlobals: true,
  },
})
