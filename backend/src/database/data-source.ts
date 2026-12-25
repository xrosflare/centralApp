/**
 * DataSource usado apenas pela CLI do TypeORM (gerar/rodar/reverter migrations).
 * Roda a partir do build: `npm run migration:generate -- src/database/migrations/NomeDaMudanca`.
 */
import { DataSource } from 'typeorm';
import { validateEnv } from '../config/env.js';
import { buildDataSourceOptions } from './database.options.js';

try {
  process.loadEnvFile('.env');
} catch {
  // Sem .env: usa apenas as variáveis já definidas no ambiente.
}

export default new DataSource(buildDataSourceOptions(validateEnv(process.env)));
