import type { SeedUser } from './users.service.js';

/**
 * Contas de desenvolvimento, criadas quando SEED_DEV_USERS=true.
 * Senhas fracas de propósito, para testar localmente; a validação do ambiente
 * impede o uso com NODE_ENV=production. O login não diferencia maiúsculas
 * ("testerA" e "testera" funcionam).
 */
export const DEV_USERS: readonly SeedUser[] = [
  {
    name: 'Administrador',
    username: 'admin',
    email: 'admin@central.local',
    password: 'admin',
    role: 'admin',
  },
  {
    name: 'Tester A',
    username: 'testera',
    email: 'testera@central.local',
    password: '12345',
    role: 'user',
  },
  {
    name: 'Tester B',
    username: 'testerb',
    email: 'testerb@central.local',
    password: '12345',
    role: 'user',
  },
];
