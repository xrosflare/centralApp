/**
 * Fluxo real de autenticação contra o PostgreSQL do .env.
 * Requer o banco rodando (`npm run db:up` na raiz). Usa as contas de
 * desenvolvimento quando SEED_DEV_USERS=true; senão, o administrador de
 * ADMIN_EMAIL / ADMIN_PASSWORD. O cadastro é testado conforme SIGNUP_ENABLED.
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
const signupEnabled = process.env.SIGNUP_ENABLED === 'true';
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

  it('GET /api/auth/options é público e informa se o cadastro está aberto', async () => {
    await request(app.getHttpServer())
      .get('/api/auth/options')
      .expect(200, { signupEnabled });
  });

  it.runIf(signupEnabled)(
    'cadastro: cria usuário comum já logado, ignora o papel enviado e recusa repetidos',
    async () => {
      const suffix = Date.now().toString(36);
      const body = {
        name: 'Pessoa de Teste',
        username: `e2e.${suffix}`,
        email: `e2e.${suffix}@example.com`,
        password: 'senhaForte123',
        role: 'admin',
      };

      await request(app.getHttpServer())
        .post('/api/auth/signup')
        .send({ ...body, password: '12345' })
        .expect(400);

      const created = await request(app.getHttpServer())
        .post('/api/auth/signup')
        .send(body)
        .expect(201);
      const userId = created.body.user.id as string;

      try {
        expect(created.body.user).toMatchObject({
          username: body.username,
          email: body.email,
          role: 'user',
          isActive: true,
        });
        const auth = `Bearer ${created.body.accessToken as string}`;

        const me = await request(app.getHttpServer())
          .get('/api/auth/me')
          .set('Authorization', auth)
          .expect(200);
        expect(me.body).toMatchObject({ id: userId, role: 'user' });

        await request(app.getHttpServer())
          .get('/api/users')
          .set('Authorization', auth)
          .expect(403);

        const repeated = await request(app.getHttpServer())
          .post('/api/auth/signup')
          .send({ ...body, email: `outro.${suffix}@example.com` })
          .expect(409);
        expect(repeated.body.message).toBe(
          'Já existe um usuário com esse nome de usuário',
        );
      } finally {
        await request(app.getHttpServer())
          .delete(`/api/users/${userId}`)
          .set('Authorization', await login(admin))
          .expect(204);
      }
    },
  );

  it.skipIf(signupEnabled)('cadastro desativado responde 403', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({
        name: 'Pessoa de Teste',
        username: 'ninguem',
        email: 'ninguem@example.com',
        password: 'senhaForte123',
      })
      .expect(403);
  });
});
