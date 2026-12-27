import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: ['./test/global-setup.ts'],
    // Um arquivo por vez: todos usam o mesmo banco, e entrar num deles apaga as
    // sessões vencidas que o contrato do store cria em outro.
    fileParallelism: false,
    // Subir a aplicação inclui conectar ao banco e preparar as contas de seed.
    hookTimeout: 30_000,
  },
});
