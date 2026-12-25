/**
 * Fluxo real de autenticação contra o PostgreSQL do .env.
 * Requer o banco rodando (`npm run db:up` na raiz). Usa as contas de
 * desenvolvimento quando SEED_DEV_USERS=true; senão, o administrador de
 * ADMIN_EMAIL / ADMIN_PASSWORD. O cadastro é testado conforme SIGNUP_ENABLED.
 *
 * O login aceita 5 tentativas por minuto por IP, e todos os testes saem do
 * mesmo IP: a sessão do admin é aberta uma vez só e reaproveitada.
 */
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { SESSION_COOKIE } from '../src/auth/session-auth.provider.js';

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

/** Os `Set-Cookie` da resposta (o supertest devolve string ou lista). */
function setCookies(response: request.Response): string[] {
  const header = response.headers['set-cookie'] as unknown;
  if (!header) return [];
  return Array.isArray(header) ? (header as string[]) : [header as string];
}

/** O `Set-Cookie` da sessão, inteiro (com os atributos). */
function sessionSetCookie(response: request.Response): string | undefined {
  return setCookies(response).find((cookie) =>
    cookie.startsWith(`${SESSION_COOKIE}=`),
  );
}

/**
 * O que o navegador mandaria de volta no header `Cookie`. Montado à mão: o
 * cookie é `Secure`, e o supertest fala http.
 */
function sessionCookie(response: request.Response): string {
  const cookie = sessionSetCookie(response);
  if (!cookie) throw new Error('A resposta não abriu sessão');
  return cookie.split(';')[0];
}

describe('Autenticação (e2e)', () => {
  let app: NestExpressApplication;
  let adminLogin: request.Response;
  let adminCookie: string;

  const login = async (credentials: { login: string; password: string }) => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send(credentials)
      .expect(200);
    return sessionCookie(response);
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();

    adminLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send(admin)
      .expect(200);
    adminCookie = sessionCookie(adminLogin);
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health responde sem autenticação', async () => {
    await request(app.getHttpServer())
      .get('/api/health')
      .expect(200, { status: 'ok' });
  });

  it('rotas protegidas exigem sessão', async () => {
    await request(app.getHttpServer()).get('/api/systems/mine').expect(401);
    await request(app.getHttpServer())
      .get('/api/users')
      .set('Cookie', `${SESSION_COOKIE}=sessao-inventada`)
      .expect(401);
  });

  it('não aceita mais token no header Authorization', async () => {
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', 'Bearer qualquer-coisa')
      .expect(401);
  });

  it('recusa credenciais inválidas sem abrir sessão', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ login: admin.login, password: 'senha-errada-123' })
      .expect(401);

    expect(response.body.message).toBe('Usuário ou senha inválidos');
    expect(sessionSetCookie(response)).toBeUndefined();
  });

  it('recusa login enviado por página de outra origem (CSRF)', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('Origin', 'https://malicioso.exemplo.com')
      .send(admin)
      .expect(403);

    expect(sessionSetCookie(response)).toBeUndefined();
  });

  it('login abre a sessão num cookie HttpOnly, Secure e SameSite=Lax, sem token no corpo', () => {
    const cookie = sessionSetCookie(adminLogin)!;

    expect(cookie).toMatch(/; HttpOnly/i);
    expect(cookie).toMatch(/; Secure/i);
    expect(cookie).toMatch(/; SameSite=Lax/i);
    expect(cookie).toMatch(/; Path=\//i);
    expect(cookie).not.toMatch(/; Domain=/i);
    expect(Object.keys(adminLogin.body as object)).toEqual(['user']);
    expect(adminLogin.body.user).toMatchObject({ role: 'admin' });
  });

  it('admin: dados do usuário → sistemas → área de administração', async () => {
    const me = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Cookie', adminCookie)
      .expect(200);
    expect(me.body).toMatchObject({ role: 'admin' });
    expect(me.body).not.toHaveProperty('passwordHash');

    const mine = await request(app.getHttpServer())
      .get('/api/systems/mine')
      .set('Cookie', adminCookie)
      .expect(200);
    expect(Array.isArray(mine.body)).toBe(true);

    await request(app.getHttpServer())
      .get('/api/users')
      .set('Cookie', adminCookie)
      .expect(200);
  });

  it.runIf(devUsers)(
    'testerA entra pelo nome de usuário (sem diferenciar maiúsculas) e não administra',
    async () => {
      const cookie = await login({ login: 'testerA', password: '12345' });

      const me = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Cookie', cookie)
        .expect(200);
      expect(me.body).toMatchObject({ username: 'testera', role: 'user' });

      await request(app.getHttpServer())
        .get('/api/users')
        .set('Cookie', cookie)
        .expect(403);
    },
  );

  it('desativar o usuário encerra a sessão dele na hora', async () => {
    const suffix = Date.now().toString(36);
    const credentials = {
      login: `e2e.sessao.${suffix}@example.com`,
      password: 'senhaForte123',
    };
    const created = await request(app.getHttpServer())
      .post('/api/users')
      .set('Cookie', adminCookie)
      .send({
        name: 'Pessoa de Teste (e2e sessão)',
        email: credentials.login,
        password: credentials.password,
      })
      .expect(201);
    const userId = created.body.id as string;

    try {
      const cookie = await login(credentials);
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Cookie', cookie)
        .expect(200);

      await request(app.getHttpServer())
        .patch(`/api/users/${userId}`)
        .set('Cookie', adminCookie)
        .send({ isActive: false })
        .expect(200);

      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Cookie', cookie)
        .expect(401);
    } finally {
      await request(app.getHttpServer())
        .delete(`/api/users/${userId}`)
        .set('Cookie', adminCookie)
        .expect(204);
    }
  });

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
        const cookie = sessionCookie(created);

        const me = await request(app.getHttpServer())
          .get('/api/auth/me')
          .set('Cookie', cookie)
          .expect(200);
        expect(me.body).toMatchObject({ id: userId, role: 'user' });

        await request(app.getHttpServer())
          .get('/api/users')
          .set('Cookie', cookie)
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
          .set('Cookie', adminCookie)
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

  it('sair sem sessão responde 204', async () => {
    await request(app.getHttpServer()).post('/api/auth/logout').expect(204);
  });

  // Por último: encerra a sessão do admin que os testes acima usaram.
  it('sair encerra a sessão no servidor: o mesmo cookie passa a dar 401', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Cookie', adminCookie)
      .expect(204);
    expect(sessionSetCookie(response)).toMatch(
      /Max-Age=0|Expires=Thu, 01 Jan 1970/i,
    );

    // O cookie antigo, guardado por quem o copiou, não vale mais.
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Cookie', adminCookie)
      .expect(401);
  });
});
