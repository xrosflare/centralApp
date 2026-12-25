import { execSync } from 'node:child_process';

/**
 * Antes dos testes e2e: compila e aplica as migrations pendentes no banco do
 * .env (a aplicação de teste roda direto do TypeScript e não as encontra).
 */
export default function setup(): void {
  execSync('npm run migration:run', { stdio: 'inherit' });
}
