/**
 * Fluxo real de autenticação contra o PostgreSQL do .env.
 * Requer o banco rodando (`docker compose up -d` na raiz) e usa o
 * administrador definido em ADMIN_EMAIL / ADMIN_PASSWORD.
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

const adminEmail = process.env.ADMIN_EMAIL!;
const adminPassword = process.env.ADMIN_PASSWORD!;

describe('Autenticação (e2e)', () => {
  let app: NestExpressApplication;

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
      .send({ email: adminEmail, password: 'senha-errada-123' })
      .expect(401);
    expect(response.body.message).toBe('E-mail ou senha inválidos');
  });

  it('login → dados do usuário → sistemas → área de administração', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: adminEmail, password: adminPassword })
      .expect(200);

    expect(login.body.tokenType).toBe('Bearer');
    expect(login.body.user).not.toHaveProperty('passwordHash');
    const auth = `Bearer ${login.body.accessToken}`;

    const me = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', auth)
      .expect(200);
    expect(me.body).toMatchObject({
      email: adminEmail.toLowerCase(),
      role: 'admin',
    });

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
});
