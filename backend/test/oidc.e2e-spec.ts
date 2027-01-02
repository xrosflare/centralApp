/**
 * Login único de ponta a ponta contra o PostgreSQL do .env: a Central como
 * provedor OpenID Connect, um navegador de mentira (cookies e redirecionamentos)
 * e duas aplicações de mentira, com um servidor de verdade que recebe os avisos
 * de saída. Contrato: INTEGRACAO.md.
 *
 * As sessões são abertas direto no SessionService: o login por senha aceita só
 * 5 tentativas por minuto e já é testado em auth.e2e-spec.ts.
 */
import {
  createHash,
  createPublicKey,
  randomBytes,
  verify,
  type JsonWebKey,
} from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { SessionService } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { SESSION_COOKIE } from '../src/auth/session-auth.provider.js';
import { CentralSessions } from '../src/oidc/central-sessions.service.js';
import { LogoutNotices } from '../src/oidc/logout-notices.service.js';
import { SystemsService } from '../src/systems/systems.service.js';
import { UsersService } from '../src/users/users.service.js';

try {
  process.loadEnvFile('.env');
} catch {
  // Variáveis já definidas no ambiente.
}

const ISSUER = process.env.OIDC_ISSUER ?? 'http://localhost:8080';
const run = randomBytes(4).toString('hex');

interface Claims extends Record<string, unknown> {
  sub: string;
  sid: string;
  aud: string;
}

interface Notice {
  path: string;
  claims: Claims;
}

interface FakeApp {
  id: string;
  clientId: string;
  secret: string;
  origin: string;
  redirectUri: string;
}

interface Tokens {
  access_token: string;
  refresh_token: string;
  id_token: string;
}

const base64 = (value: string) => Buffer.from(value, 'base64url');
const claimsOf = (jwt: string) =>
  JSON.parse(base64(jwt.split('.')[1]).toString()) as Claims;
const headerOf = (jwt: string) =>
  JSON.parse(base64(jwt.split('.')[0]).toString()) as {
    kid: string;
    alg: string;
    typ: string;
  };

describe('Login único (e2e)', () => {
  let app: NestExpressApplication;
  let listener: Server;
  let notices: Notice[];
  let agenda: FakeApp;
  let notas: FakeApp;
  let adminId: string;
  let anaId: string;
  const http = () => request(app.getHttpServer());

  /** Um navegador: guarda cookies e segue só os redirecionamentos da Central. */
  class Browser {
    readonly cookies = new Map<string, string>();

    /** Abre a sessão da Central, como a tela de login faria. */
    async signIn(userId: string) {
      const { cookie } = await app.get(SessionService).create(userId);
      this.store([cookie]);
      return this;
    }

    async go(url: string): Promise<{ status: number; location: string }> {
      const target = new URL(url, ISSUER);
      const response = await http()
        .get(target.pathname + target.search)
        // Como um navegador: sem isto, o provedor responde os erros em JSON.
        .set('Accept', 'text/html')
        .set('Cookie', this.header());
      this.store((response.headers['set-cookie'] as unknown as string[]) ?? []);
      return {
        status: response.status,
        location: response.headers.location ?? '',
      };
    }

    /** Segue até sair do provedor: uma tela da Central ou a aplicação. */
    async follow(url: string): Promise<string> {
      let next = url;
      for (let step = 0; step < 8; step++) {
        const { pathname, origin } = new URL(next, ISSUER);
        const inside =
          origin === new URL(ISSUER).origin &&
          /^\/(oidc|api\/oidc)\//.test(pathname);
        if (!inside) return next;
        const { status, location } = await this.go(next);
        expect(status, `${next} deveria redirecionar`).toBeGreaterThan(300);
        next = location;
      }
      throw new Error('Redirecionamentos demais');
    }

    private header() {
      return [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    }

    private store(setCookies: string[]) {
      for (const line of setCookies) {
        const [pair] = line.split(';');
        const at = pair.indexOf('=');
        const name = pair.slice(0, at);
        const value = pair.slice(at + 1);
        if (!value || /max-age=0|01 jan 1970/i.test(line)) {
          this.cookies.delete(name);
        } else this.cookies.set(name, value);
      }
    }
  }

  function loginRequest(target: FakeApp, changes: Record<string, string> = {}) {
    const verifier = randomBytes(32).toString('base64url');
    const url = new URL('/oidc/authorize', ISSUER);
    url.search = new URLSearchParams({
      client_id: target.clientId,
      redirect_uri: target.redirectUri,
      response_type: 'code',
      scope: 'openid profile email',
      state: 'estado-da-aplicacao',
      nonce: 'nonce-da-aplicacao',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
      ...changes,
    }).toString();
    return { url: url.href, verifier };
  }

  const token = (target: FakeApp, body: Record<string, string>) =>
    http()
      .post('/oidc/token')
      .auth(target.clientId, target.secret)
      .type('form')
      .send(body);

  const refresh = (target: FakeApp, tokens: Tokens) =>
    token(target, {
      grant_type: 'refresh_token',
      refresh_token: tokens.refresh_token,
    });

  /** Login completo de quem já está na Central: devolve os tokens da aplicação. */
  async function enter(browser: Browser, target: FakeApp): Promise<Tokens> {
    const { url, verifier } = loginRequest(target);
    const back = new URL(await browser.follow(url));
    expect(back.origin + back.pathname).toBe(target.redirectUri);
    const response = await token(target, {
      grant_type: 'authorization_code',
      code: back.searchParams.get('code')!,
      redirect_uri: target.redirectUri,
      code_verifier: verifier,
    }).expect(200);
    return response.body as Tokens;
  }

  /** Confere a assinatura pelo JWKS publicado, como a aplicação faz. */
  async function verified(jwt: string): Promise<Claims> {
    const { body } = await http().get('/oidc/jwks').expect(200);
    const { kid, alg } = headerOf(jwt);
    const key = (body as { keys: (JsonWebKey & { kid: string })[] }).keys.find(
      (item) => item.kid === kid,
    );
    expect(alg).toBe('ES256');
    const [head, payload, signature] = jwt.split('.');
    const valid = verify(
      'sha256',
      Buffer.from(`${head}.${payload}`),
      {
        key: createPublicKey({ key: key!, format: 'jwk' }),
        dsaEncoding: 'ieee-p1363',
      },
      base64(signature),
    );
    expect(valid, 'assinatura do token').toBe(true);
    return claimsOf(jwt);
  }

  async function registerApp(name: string, origin: string): Promise<FakeApp> {
    const systems = app.get(SystemsService);
    const { id } = await systems.create({
      name: `${name} ${run}`,
      url: origin,
    });
    const redirectUri = `${origin}/${name}/callback`;
    const { credentials } = await systems.setIntegration(id, {
      redirectUris: [redirectUri],
      postLogoutRedirectUris: [`${origin}/saiu`],
      backchannelLogoutUri: `${origin}/${name}/aviso`,
    });
    return {
      id,
      clientId: credentials!.clientId,
      secret: credentials!.clientSecret,
      origin,
      redirectUri,
    };
  }

  const createUser = async (name: string, role: 'admin' | 'user' = 'user') => {
    const user = await app.get(UsersService).create({
      name,
      username: `e2e.${name.toLowerCase()}.${run}`,
      email: `e2e.${name.toLowerCase()}.${run}@exemplo.com`,
      password: 'senhaForte123',
      role,
    });
    return user.id;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();

    listener = createServer((req, res) => {
      let body = '';
      req.on('data', (chunk: Buffer) => (body += chunk.toString()));
      req.on('end', () => {
        const jwt = new URLSearchParams(body).get('logout_token') ?? '';
        void verified(jwt).then((claims) => {
          expect(headerOf(jwt).typ).toBe('logout+jwt');
          notices.push({ path: req.url!, claims });
          res.writeHead(204).end();
        });
      });
    });
    await new Promise<void>((done) => listener.listen(0, 'localhost', done));
    const origin = `http://localhost:${(listener.address() as AddressInfo).port}`;

    notices = [];
    adminId = await createUser('Chefe', 'admin');
    agenda = await registerApp('agenda', origin);
    notas = await registerApp('notas', origin);
  });

  beforeEach(async () => {
    anaId = await createUser('Ana');
    await app.get(UsersService).setSystems(anaId, [agenda.id, notas.id]);
    notices = [];
  });

  afterEach(async () => {
    await app
      .get(UsersService)
      .remove(anaId, adminId)
      .catch(() => {});
  });

  afterAll(async () => {
    const dataSource = app.get(DataSource);
    for (const system of [agenda, notas]) {
      await dataSource.query('DELETE FROM systems WHERE id = $1', [system.id]);
    }
    await dataSource.query('DELETE FROM sessions WHERE user_id = $1', [
      adminId,
    ]);
    await dataSource.query('DELETE FROM users WHERE id = $1', [adminId]);
    await app.close();
    listener.closeAllConnections();
    await new Promise((done) => listener.close(done));
  });

  describe('cadastro na administração', () => {
    const addresses = {
      redirectUris: ['http://localhost:8090/callback'],
      postLogoutRedirectUris: ['http://localhost:8090/saiu'],
      backchannelLogoutUri: 'http://localhost:8090/aviso',
    };
    let system: { id: string };
    let chefe: string;

    const as = (cookie: string, method: 'put' | 'post' | 'delete', path = '') =>
      http()
        [method](`/api/systems/${system.id}/integration${path}`)
        .set('Cookie', cookie);

    beforeAll(async () => {
      chefe = (await app.get(SessionService).create(adminId)).cookie;
      system = await app
        .get(SystemsService)
        .create({ name: `Cadastro ${run}`, url: 'http://localhost:8090' });
    });

    afterAll(() => app.get(SystemsService).remove(system.id));

    it('só o administrador mexe no login único', async () => {
      const ana = (await app.get(SessionService).create(anaId)).cookie;

      await as(ana, 'put').send(addresses).expect(403);
      await as(ana, 'post', '/secret').expect(403);
      await as(ana, 'delete').expect(403);
      await http()
        .put(`/api/systems/${system.id}/integration`)
        .send(addresses)
        .expect(401);
    });

    it('recusa endereço de retorno sem https fora do localhost', async () => {
      const { body } = await as(chefe, 'put')
        .send({ ...addresses, redirectUris: ['http://exemplo.com/callback'] })
        .expect(400);

      expect(JSON.stringify(body)).toContain('Use https://');
    });

    it('liga, mostra o segredo uma vez só, troca e desliga', async () => {
      const linked = await as(chefe, 'put').send(addresses).expect(200);
      const { clientId, clientSecret } = linked.body.credentials as {
        clientId: string;
        clientSecret: string;
      };
      const changed = await as(chefe, 'put').send(addresses).expect(200);
      expect(changed.body.credentials).toBeNull();
      const list = await http()
        .get('/api/systems')
        .set('Cookie', chefe)
        .expect(200);
      expect(JSON.stringify(list.body)).toContain(clientId);
      expect(JSON.stringify(list.body)).not.toMatch(/secret/i);

      const attempt = (secret: string) =>
        http()
          .post('/oidc/token')
          .auth(clientId, secret)
          .type('form')
          .send({ grant_type: 'refresh_token', refresh_token: 'inventado' });
      // 400: a aplicação provou quem é, e só o token não existe.
      await attempt(clientSecret).expect(400);
      const renewed = await as(chefe, 'post', '/secret').expect(201);
      await attempt(clientSecret).expect(401);
      await attempt(
        (renewed.body.credentials as { clientSecret: string }).clientSecret,
      ).expect(400);

      const off = await as(chefe, 'delete').expect(200);
      expect(off.body.integration).toBeNull();
      await as(chefe, 'post', '/secret').expect(409);
    });
  });

  describe('o que a Central publica', () => {
    it('anuncia os endereços pelo issuer, mesmo com outro Host na chamada', async () => {
      const { body } = await http()
        .get('/.well-known/openid-configuration')
        .set('Host', 'malicioso.exemplo.com')
        .set('X-Forwarded-Host', 'malicioso.exemplo.com')
        .expect(200);

      expect(body).toMatchObject({
        issuer: ISSUER,
        authorization_endpoint: `${ISSUER}/oidc/authorize`,
        token_endpoint: `${ISSUER}/oidc/token`,
        userinfo_endpoint: `${ISSUER}/oidc/userinfo`,
        jwks_uri: `${ISSUER}/oidc/jwks`,
        end_session_endpoint: `${ISSUER}/oidc/logout`,
        backchannel_logout_supported: true,
        backchannel_logout_session_supported: true,
        id_token_signing_alg_values_supported: ['ES256'],
        response_types_supported: ['code'],
      });
    });

    it('publica só a parte pública das chaves', async () => {
      const { body } = await http().get('/oidc/jwks').expect(200);

      const { keys } = body as { keys: JsonWebKey[] };
      expect(keys.length).toBeGreaterThan(0);
      for (const key of keys) expect(key).not.toHaveProperty('d');
    });
  });

  describe('entrar', () => {
    it('sem sessão, pede o login e depois segue para a aplicação', async () => {
      const browser = new Browser();
      const { url, verifier } = loginRequest(agenda);

      const screen = new URL(await browser.follow(url), ISSUER);
      expect(screen.pathname).toBe('/login');
      const back = screen.searchParams.get('continuar')!;
      expect(back).toMatch(/^\/api\/oidc\/interaction\/[\w-]+$/);

      await browser.signIn(anaId);
      const callback = new URL(await browser.follow(back));
      expect(callback.origin + callback.pathname).toBe(agenda.redirectUri);
      expect(callback.searchParams.get('state')).toBe('estado-da-aplicacao');

      const { body } = await token(agenda, {
        grant_type: 'authorization_code',
        code: callback.searchParams.get('code')!,
        redirect_uri: agenda.redirectUri,
        code_verifier: verifier,
      }).expect(200);
      expect(await verified((body as Tokens).id_token)).toMatchObject({
        iss: ISSUER,
        aud: agenda.clientId,
        sub: anaId,
        nonce: 'nonce-da-aplicacao',
        sid: expect.any(String),
      });
    });

    it('quem já entrou na Central não vê tela nenhuma', async () => {
      const browser = await new Browser().signIn(anaId);

      const tokens = await enter(browser, agenda);

      const { body } = await http()
        .get('/oidc/userinfo')
        .auth(tokens.access_token, { type: 'bearer' })
        .expect(200);
      expect(body).toMatchObject({
        sub: anaId,
        name: 'Ana',
        preferred_username: `e2e.ana.${run}`,
        email_verified: false,
      });
      expect(body).not.toHaveProperty('role');
    });

    it('sem o sistema liberado, avisa; liberado depois, o mesmo login continua', async () => {
      await app.get(UsersService).setSystems(anaId, [notas.id]);
      const browser = await new Browser().signIn(anaId);

      const screen = new URL(
        await browser.follow(loginRequest(agenda).url),
        ISSUER,
      );
      expect(screen.pathname).toBe('/sem-acesso');

      await app.get(UsersService).setSystems(anaId, [agenda.id]);
      const callback = await browser.follow(
        screen.searchParams.get('continuar')!,
      );
      expect(callback.startsWith(agenda.redirectUri)).toBe(true);
    });

    it('com o sistema inativo ninguém entra', async () => {
      const systems = app.get(SystemsService);
      await systems.update(agenda.id, { isActive: false });
      try {
        const browser = await new Browser().signIn(adminId);
        const screen = await browser.follow(loginRequest(agenda).url);
        expect(screen).toMatch(/^\/sem-acesso\?/);
      } finally {
        await systems.update(agenda.id, { isActive: true });
      }
    });

    it('o cookie do provedor sozinho, sem a sessão da Central, não abre nada', async () => {
      const browser = await new Browser().signIn(anaId);
      await enter(browser, agenda);

      browser.cookies.delete(SESSION_COOKIE);
      const screen = await browser.follow(loginRequest(agenda).url);

      expect(screen).toMatch(/^\/login\?/);
    });

    it('login vencido ou de outro navegador volta ao portal', async () => {
      const screen = await http()
        .get('/api/oidc/interaction/inventado')
        .expect(303);
      expect(screen.headers.location).toBe('/');
    });

    it('o endereço de um login não serve para concluir outro', async () => {
      const browser = await new Browser().signIn(anaId);
      await browser.go(loginRequest(agenda).url);

      const { location } = await browser.go('/api/oidc/interaction/inventado');

      expect(location).toBe('/');
    });
  });

  describe('o que é recusado', () => {
    it('endereço de retorno que não está no cadastro', async () => {
      const { location } = await new Browser().go(
        loginRequest(agenda, {
          redirect_uri: 'https://malicioso.exemplo.com/callback',
        }).url,
      );
      expect(location).toBe('/problema-no-login?codigo=invalid_redirect_uri');
    });

    it('aplicação que não existe', async () => {
      const { location } = await new Browser().go(
        loginRequest(agenda, { client_id: 'ninguem' }).url,
      );
      expect(location).toBe('/problema-no-login?codigo=invalid_client');
    });

    it('login sem PKCE', async () => {
      const url = new URL(loginRequest(agenda).url);
      url.searchParams.delete('code_challenge');
      url.searchParams.delete('code_challenge_method');

      const { location } = await new Browser().go(url.href);

      expect(new URL(location).searchParams.get('error')).toBe(
        'invalid_request',
      );
    });

    it('segredo errado, ou o code de outra aplicação', async () => {
      const browser = await new Browser().signIn(anaId);
      const { url, verifier } = loginRequest(agenda);
      const callback = new URL(await browser.follow(url));
      const exchange = {
        grant_type: 'authorization_code',
        code: callback.searchParams.get('code')!,
        redirect_uri: agenda.redirectUri,
        code_verifier: verifier,
      };

      await token({ ...agenda, secret: 'errado' }, exchange).expect(401);
      await token(notas, exchange).expect(400);
      await token(agenda, {
        ...exchange,
        code_verifier: 'x'.repeat(43),
      }).expect(400);
    });

    it('usar o mesmo code duas vezes derruba os tokens da primeira', async () => {
      const browser = await new Browser().signIn(anaId);
      const { url, verifier } = loginRequest(agenda);
      const callback = new URL(await browser.follow(url));
      const exchange = {
        grant_type: 'authorization_code',
        code: callback.searchParams.get('code')!,
        redirect_uri: agenda.redirectUri,
        code_verifier: verifier,
      };
      const first = await token(agenda, exchange).expect(200);

      await token(agenda, exchange).expect(400);

      await refresh(agenda, first.body as Tokens).expect(400);
    });
  });

  describe('sair', () => {
    it('sair na Central avisa todas as aplicações abertas e encerra a renovação', async () => {
      const browser = await new Browser().signIn(anaId);
      const naAgenda = await enter(browser, agenda);
      const nasNotas = await enter(browser, notas);
      await refresh(agenda, naAgenda).expect(200);

      await http()
        .post('/api/auth/logout')
        .set(
          'Cookie',
          `${SESSION_COOKIE}=${browser.cookies.get(SESSION_COOKIE)}`,
        )
        .expect(204);

      expect(notices.map(({ path }) => path).sort()).toEqual([
        '/agenda/aviso',
        '/notas/aviso',
      ]);
      const notice = notices.find(({ path }) => path === '/agenda/aviso')!;
      expect(notice.claims).toMatchObject({
        iss: ISSUER,
        aud: agenda.clientId,
        sub: anaId,
        sid: claimsOf(naAgenda.id_token).sid,
        events: { 'http://schemas.openid.net/event/backchannel-logout': {} },
      });
      expect(notice.claims).not.toHaveProperty('nonce');
      await refresh(agenda, naAgenda).expect(400);
      await refresh(notas, nasNotas).expect(400);
    });

    it('sair numa aplicação encerra a Central e avisa as outras', async () => {
      const browser = await new Browser().signIn(anaId);
      const naAgenda = await enter(browser, agenda);
      await enter(browser, notas);
      const cookie = browser.cookies.get(SESSION_COOKIE)!;

      const { location } = await browser.go(
        `/oidc/logout?${new URLSearchParams({
          id_token_hint: naAgenda.id_token,
          post_logout_redirect_uri: `${agenda.origin}/saiu`,
          state: 'volta',
        }).toString()}`,
      );

      expect(location).toBe(`${agenda.origin}/saiu?state=volta`);
      expect(browser.cookies.has(SESSION_COOKIE)).toBe(false);
      expect(notices.map(({ path }) => path)).toContain('/notas/aviso');
      await http()
        .get('/api/auth/me')
        .set('Cookie', `${SESSION_COOKIE}=${cookie}`)
        .expect(401);
    });

    it('um link de saída sem o ID token não desloga ninguém', async () => {
      const browser = await new Browser().signIn(anaId);
      const tokens = await enter(browser, agenda);

      const { location } = await browser.go(
        `/oidc/logout?client_id=${agenda.clientId}`,
      );

      expect(location).toBe('/');
      expect(notices).toEqual([]);
      await refresh(agenda, tokens).expect(200);
    });

    it('sair numa aplicação depois de a Central já ter saído volta à aplicação', async () => {
      const browser = await new Browser().signIn(anaId);
      const tokens = await enter(browser, agenda);
      await http()
        .post('/api/auth/logout')
        .set(
          'Cookie',
          `${SESSION_COOKIE}=${browser.cookies.get(SESSION_COOKIE)}`,
        )
        .expect(204);
      browser.cookies.delete(SESSION_COOKIE);

      const { location } = await browser.go(
        `/oidc/logout?${new URLSearchParams({
          id_token_hint: tokens.id_token,
          post_logout_redirect_uri: `${agenda.origin}/saiu`,
        }).toString()}`,
      );
      expect(location).toBe(`${agenda.origin}/saiu`);

      // Sem o ID token não há endereço de confiança: só o portal.
      const semToken = await browser.go(
        `/oidc/logout?${new URLSearchParams({
          client_id: agenda.clientId,
          post_logout_redirect_uri: 'https://malicioso.exemplo.com/',
        }).toString()}`,
      );
      expect(semToken.location).not.toContain('malicioso');
    });

    it('não volta para um endereço fora do cadastro', async () => {
      const browser = await new Browser().signIn(anaId);
      const tokens = await enter(browser, agenda);

      const { location } = await browser.go(
        `/oidc/logout?${new URLSearchParams({
          id_token_hint: tokens.id_token,
          post_logout_redirect_uri: 'https://malicioso.exemplo.com/',
        }).toString()}`,
      );

      expect(location).toBe('/problema-no-login?codigo=invalid_request');
    });
  });

  describe('perder o acesso', () => {
    it('usuário desativado cai de todas as aplicações na hora', async () => {
      const tokens = await enter(await new Browser().signIn(anaId), agenda);

      await app.get(UsersService).update(anaId, { isActive: false }, adminId);

      expect(notices.map(({ path }) => path)).toEqual(['/agenda/aviso']);
      await refresh(agenda, tokens).expect(400);
    });

    it('usuário excluído cai de todas as aplicações na hora', async () => {
      const tokens = await enter(await new Browser().signIn(anaId), agenda);

      await app.get(UsersService).remove(anaId, adminId);

      expect(notices.map(({ claims }) => claims.sub)).toEqual([anaId]);
      await refresh(agenda, tokens).expect(400);
    });

    it('perder um sistema derruba só ele', async () => {
      const browser = await new Browser().signIn(anaId);
      const naAgenda = await enter(browser, agenda);
      const nasNotas = await enter(browser, notas);

      await app.get(UsersService).setSystems(anaId, [notas.id]);

      expect(notices.map(({ path }) => path)).toEqual(['/agenda/aviso']);
      await refresh(agenda, naAgenda).expect(400);
      await refresh(notas, nasNotas).expect(200);
    });

    it('a renovação confere a liberação mesmo que ninguém tenha avisado', async () => {
      const tokens = await enter(await new Browser().signIn(anaId), agenda);

      // Direto no banco, sem passar pela aplicação: nenhum aviso sai.
      await app
        .get(DataSource)
        .query(
          'DELETE FROM user_systems WHERE user_id = $1 AND system_id = $2',
          [anaId, agenda.id],
        );

      expect(notices).toEqual([]);
      await refresh(agenda, tokens).expect(400);
    });

    it('desligar o login único de um sistema avisa antes de sumir com o cadastro', async () => {
      const systems = app.get(SystemsService);
      const passageira = await registerApp('passageira', agenda.origin);
      try {
        const browser = await new Browser().signIn(adminId);
        await enter(browser, passageira);

        await systems.removeIntegration(passageira.id);

        expect(notices.map(({ path }) => path)).toEqual(['/passageira/aviso']);
        expect((await systems.findOne(passageira.id)).integration).toBeNull();
      } finally {
        await systems.remove(passageira.id);
      }
    });

    it('sessão vencida por falta de uso é avisada na varredura, uma vez só', async () => {
      const browser = await new Browser().signIn(anaId);
      const tokens = await enter(browser, agenda);
      await app
        .get(DataSource)
        .query(
          `UPDATE sessions SET last_active_at = now() - interval '30 days' WHERE user_id = $1`,
          [anaId],
        );

      await refresh(agenda, tokens).expect(400);
      const sweeper = app.get(LogoutNotices);
      await Promise.all([sweeper.send(), sweeper.send()]);

      expect(notices.map(({ path }) => path)).toEqual(['/agenda/aviso']);
    });

    it('o uso registrado com atraso não reabre a sessão vencida', async () => {
      const tokens = await enter(await new Browser().signIn(anaId), agenda);
      const dataSource = app.get(DataSource);
      const [{ uid }] = await dataSource
        .query(
          `UPDATE sessions s SET last_active_at = now() - interval '30 days'
           FROM oidc_payloads p
          WHERE s.user_id = $1 AND p.model = 'Session' AND p.central_session_id = s.id
          RETURNING p.uid`,
          [anaId],
        )
        .then(([rows]: [{ uid: string }[], number]) => rows);

      // A Central registra o uso depois de responder: aqui, tarde demais.
      await app.get(CentralSessions).touchByUid(uid);

      await refresh(agenda, tokens).expect(400);
    });

    it('usar a aplicação renova o tempo sem uso da Central', async () => {
      const tokens = await enter(await new Browser().signIn(anaId), agenda);
      const dataSource = app.get(DataSource);
      await dataSource.query(
        `UPDATE sessions SET last_active_at = now() - interval '10 minutes' WHERE user_id = $1`,
        [anaId],
      );

      await refresh(agenda, tokens).expect(200);

      await vi.waitFor(async () => {
        const [row] = await dataSource.query(
          `SELECT last_active_at > now() - interval '1 minute' AS recent FROM sessions WHERE user_id = $1`,
          [anaId],
        );
        expect(row).toEqual({ recent: true });
      });
    });
  });

  describe('contas excluídas', () => {
    const missing = (body: object, target: Partial<FakeApp> = agenda) =>
      http()
        .post('/api/oidc/accounts/missing')
        .auth(target.clientId ?? '', target.secret ?? '')
        .send(body);

    it('diz ao app quais das contas que ele guarda foram excluídas', async () => {
      const brunoId = await createUser('Bruno');
      await app.get(UsersService).remove(brunoId, adminId);

      await missing({ subs: [anaId, brunoId, brunoId, adminId] }).expect(200, {
        missing: [brunoId],
      });
    });

    it('conta desativada, sem acesso ou escrita em maiúsculas não é conta excluída', async () => {
      await app.get(UsersService).update(anaId, { isActive: false }, adminId);
      await app.get(UsersService).setSystems(anaId, []);

      await missing({ subs: [anaId.toUpperCase()] }).expect(200, {
        missing: [],
      });
    });

    it('só responde a um app integrado, com o segredo dele', async () => {
      const subs = [anaId];
      await http()
        .post('/api/oidc/accounts/missing')
        .send({ subs })
        .expect(401);
      await missing({ subs }, { ...agenda, secret: notas.secret }).expect(401);
      await missing({ subs }, { clientId: 'outro', secret: 'x' }).expect(401);
    });

    it('app inativo na Central não tem resposta', async () => {
      const systems = app.get(SystemsService);
      await systems.update(agenda.id, { isActive: false });
      try {
        await missing({ subs: [anaId] }).expect(401);
      } finally {
        await systems.update(agenda.id, { isActive: true });
      }
    });

    it('a sessão de uma pessoa, mesmo administradora, não serve', async () => {
      const { cookie } = await app.get(SessionService).create(adminId);
      await http()
        .post('/api/oidc/accounts/missing')
        .set('Cookie', cookie.split(';')[0])
        .send({ subs: [anaId] })
        .expect(401);
    });

    it('recusa uma lista inválida', async () => {
      await missing({ subs: ['ana'] }).expect(400);
      await missing({}).expect(400);
    });
  });

  it('nenhuma credencial fica legível no banco', async () => {
    const browser = await new Browser().signIn(anaId);
    const tokens = await enter(browser, agenda);

    const rows = JSON.stringify(
      await app.get(DataSource).query(
        `SELECT p.id, p.payload, s.client_secret_hash, k.encrypted_jwk
             FROM oidc_payloads p, systems s, oidc_signing_keys k
            WHERE p.model IN ('RefreshToken', 'AccessToken', 'Session')`,
      ),
    );

    for (const secret of [
      tokens.refresh_token,
      tokens.access_token,
      agenda.secret,
      browser.cookies.get(SESSION_COOKIE)!,
      browser.cookies.get('central_oidc_session')!,
    ]) {
      expect(rows).not.toContain(secret);
    }
    expect(rows).not.toContain('"d"');
  });
});
