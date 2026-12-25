import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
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
