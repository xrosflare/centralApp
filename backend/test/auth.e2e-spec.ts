/**
 * Fluxo real de autenticação contra o PostgreSQL do .env.
 * Requer o banco rodando (`npm run db:up` na raiz). Usa as contas de
 * desenvolvimento quando SEED_DEV_USERS=true; senão, o administrador de
 * ADMIN_EMAIL / ADMIN_PASSWORD.
 */
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';

try {
  process.loadEnvFile('.env');
} catch {
  // Variáveis já definidas no ambiente.
}

const devUsers = process.env.SEED_DEV_USERS === 'true';
const admin = devUsers
  ? { login: 'admin', password: 'admin' }
  : { login: process.env.ADMIN_EMAIL!, password: process.env.ADMIN_PASSWORD! };

describe('Autenticação (e2e)', () => {
  let app: NestExpressApplication;

  const login = async (credentials: { login: string; password: string }) => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send(credentials)
      .expect(200);
    return `Bearer ${response.body.accessToken as string}`;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health responde sem autenticação', async () => {
    await request(app.getHttpServer())
      .get('/api/health')
      .expect(200, { status: 'ok' });
  });

  it('rotas protegidas exigem token', async () => {
    await request(app.getHttpServer()).get('/api/systems/mine').expect(401);
    await request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', 'Bearer token-invalido')
      .expect(401);
  });

  it('recusa credenciais inválidas', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ login: admin.login, password: 'senha-errada-123' })
      .expect(401);
    expect(response.body.message).toBe('Usuário ou senha inválidos');
  });

  it('admin: login → dados do usuário → sistemas → área de administração', async () => {
    const auth = await login(admin);

    const me = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', auth)
      .expect(200);
    expect(me.body).toMatchObject({ role: 'admin' });
    expect(me.body).not.toHaveProperty('passwordHash');

    const mine = await request(app.getHttpServer())
      .get('/api/systems/mine')
      .set('Authorization', auth)
      .expect(200);
    expect(Array.isArray(mine.body)).toBe(true);

    await request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', auth)
      .expect(200);
  });

  it.runIf(devUsers)(
    'testerA entra pelo nome de usuário (sem diferenciar maiúsculas) e não administra',
    async () => {
      const auth = await login({ login: 'testerA', password: '12345' });

      const me = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', auth)
        .expect(200);
      expect(me.body).toMatchObject({ username: 'testera', role: 'user' });

      await request(app.getHttpServer())
        .get('/api/users')
        .set('Authorization', auth)
        .expect(403);
    },
  );
});
