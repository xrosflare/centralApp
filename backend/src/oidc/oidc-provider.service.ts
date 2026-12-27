import type { IncomingMessage, ServerResponse } from 'node:http';
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Provider,
  interactionPolicy,
  type Configuration,
  type KoaContextWithOIDC,
} from 'oidc-provider';
import { AccessChanges } from '../access/access-changes.js';
import { deriveKey, matchesSha256 } from '../common/secrets.js';
import { durationToMs, oidcSecret, type Env } from '../config/env.js';
import { SystemsService } from '../systems/systems.service.js';
import { UsersService } from '../users/users.service.js';
import {
  centralSessionId,
  CentralSessions,
  CLEAR_SESSION_COOKIE,
} from './central-sessions.service.js';
import { localCaTrust } from '../config/local-ca.js';
import { localFetch } from './local-fetch.js';
import { OidcStore } from './oidc.store.js';
import { SigningKeysService, type SigningJwk } from './signing-keys.service.js';

/** Rota do Nest que decide se o login pode seguir (`OidcController`). */
export const INTERACTION_PATH = '/api/oidc/interaction';

/** Endereços que o provedor atende; o resto da Central passa direto. */
const PROVIDER_PATHS =
  /^\/(?:oidc\/|\.well-known\/openid-configuration(?:\?|$))/;

const MINUTE = 60;

/**
 * O provedor OpenID Connect da Central (login único), feito com a biblioteca
 * certificada `oidc-provider`. Aqui fica a configuração: quem pode entrar, por
 * quanto tempo e o que acontece ao sair. O contrato está no INTEGRACAO.md.
 */
@Injectable()
export class OidcProviderService implements OnModuleInit {
  private readonly logger = new Logger('LoginUnico');
  private readonly issuer: URL;
  private current?: { provider: Provider; kid: string };

  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly store: OidcStore,
    private readonly keys: SigningKeysService,
    private readonly users: UsersService,
    private readonly systems: SystemsService,
    private readonly central: CentralSessions,
    private readonly access: AccessChanges,
  ) {
    this.issuer = new URL(config.get('OIDC_ISSUER', { infer: true }));
  }

  onModuleInit(): Promise<void> {
    return this.refreshKeys();
  }

  /** O provedor em uso (outro objeto depois de uma troca de chaves). */
  get provider(): Provider {
    if (!this.current) throw new Error('O provedor ainda não iniciou');
    return this.current.provider;
  }

  /** Recria o provedor quando a chave que assina mudou. */
  async refreshKeys(): Promise<void> {
    const jwks = await this.keys.load();
    if (this.current?.kid === jwks[0].kid) return;
    this.current = { provider: this.build(jwks), kid: jwks[0].kid };
  }

  /** Middleware do Express: atende os endereços do provedor. */
  handle(
    request: IncomingMessage,
    response: ServerResponse,
    next: () => void,
  ): void {
    if (!PROVIDER_PATHS.test(request.url ?? '')) return next();
    // Os endereços publicados saem sempre do issuer, nunca do que o cliente
    // mandou: vale atrás de qualquer proxy e não dá para forjar o Host.
    request.headers.host = this.issuer.host;
    request.headers['x-forwarded-proto'] = this.issuer.protocol.slice(0, -1);
    delete request.headers['x-forwarded-host'];
    void this.provider.callback()(request, response);
  }

  private build(jwks: SigningJwk[]): Provider {
    const provider = new Provider(this.issuer.origin, this.options(jwks));
    provider.proxy = true;
    // O cadastro guarda só o hash do segredo (SystemsService).
    provider.Client.prototype.compareClientSecret = function (actual) {
      return matchesSha256(actual, this.clientSecret ?? '');
    };

    provider.use(async (ctx, next) => {
      await next();
      const { oidc } = ctx as KoaContextWithOIDC;
      // Saída sem ninguém logado aqui (a sessão já tinha acabado): a biblioteca
      // responderia uma página com um formulário que depende dessa sessão. Não
      // há o que encerrar, só para onde voltar; o destino ela já conferiu.
      if (oidc?.route === 'end_session' && ctx.status === 200) {
        this.returnFromSignOut(ctx as KoaContextWithOIDC);
      }
    });

    provider.on('grant.success', (ctx) => {
      const uid = ctx.oidc.entities.RefreshToken?.sessionUid;
      if (!uid) return;
      this.central.touchByUid(uid).catch((error: Error) => {
        this.logger.warn(`Uso da sessão não registrado: ${error.message}`);
      });
    });
    provider.on('server_error', (_ctx, error) => this.logger.error(error));
    provider.on('authorization.error', (ctx, error) => {
      this.logger.warn(
        `Login recusado para "${ctx.oidc.client?.clientId ?? 'cliente desconhecido'}": ${error.message}`,
      );
    });
    return provider;
  }

  private options(jwks: SigningJwk[]): Configuration {
    const session =
      durationToMs(this.config.get('SESSION_ABSOLUTE_TTL', { infer: true })) /
      1000;
    const cookie = {
      httpOnly: true,
      sameSite: 'lax',
      signed: true,
      secure: this.issuer.protocol === 'https:',
    } as const;
    const policy = interactionPolicy.base();
    // Sem tela de consentimento: as aplicações são todas da casa.
    policy.remove('consent');

    return {
      adapter: (model: string) => this.store.adapterFor(model),
      jwks: { keys: jwks } as Configuration['jwks'],
      fetch: localFetch({
        gateway: this.config.get('LOCALHOST_GATEWAY', { infer: true }),
        lanHost: this.config.get('LAN_HOST', { infer: true }),
        trustLocalCa: localCaTrust(
          this.config.get('LAN_CA_FILE', { infer: true }),
        ),
      }) as Configuration['fetch'],

      routes: {
        authorization: '/oidc/authorize',
        token: '/oidc/token',
        userinfo: '/oidc/userinfo',
        jwks: '/oidc/jwks',
        end_session: '/oidc/logout',
      },
      scopes: ['openid', 'profile', 'email'],
      claims: {
        openid: ['sub'],
        profile: ['name', 'preferred_username', 'updated_at'],
        email: ['email', 'email_verified'],
      },
      responseTypes: ['code'],
      clientAuthMethods: ['client_secret_basic', 'client_secret_post'],
      clientDefaults: {
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'client_secret_basic',
        id_token_signed_response_alg: 'ES256',
      },
      enabledJWA: { idTokenSigningAlgValues: ['ES256'] },
      pkce: { required: () => true },

      features: {
        devInteractions: { enabled: false },
        resourceIndicators: { enabled: false },
        backchannelLogout: { enabled: true },
        rpInitiatedLogout: {
          enabled: true,
          logoutSource: (ctx) => this.signOut(ctx),
          postLogoutSuccessSource: (ctx) => ctx.redirect('/'),
        },
      },

      cookies: {
        keys: [
          deriveKey(oidcSecret(this.config), 'central-oidc-cookies').toString(
            'base64url',
          ),
        ],
        // No localhost, os cookies valem para todas as portas: nomes próprios.
        names: {
          session: 'central_oidc_session',
          interaction: 'central_oidc_interaction',
          resume: 'central_oidc_resume',
        },
        long: cookie,
        short: cookie,
      },
      // Nada dura mais que a sessão da Central. O refresh token só serve para a
      // aplicação perguntar, a cada 5 minutos, se a sessão ainda vale.
      ttl: {
        Session: session,
        Grant: session,
        RefreshToken: session,
        AccessToken: 5 * MINUTE,
        IdToken: 5 * MINUTE,
        AuthorizationCode: MINUTE,
        Interaction: 60 * MINUTE,
      },
      issueRefreshToken: (_ctx, client) =>
        client.grantTypeAllowed('refresh_token'),
      // O cliente prova quem é com o segredo, então o token não precisa girar:
      // girar faria duas renovações simultâneas parecerem roubo de token.
      rotateRefreshToken: false,

      interactions: {
        policy,
        url: (_ctx, interaction) => `${INTERACTION_PATH}/${interaction.uid}`,
      },
      findAccount: (ctx, sub) => this.findAccount(ctx, sub),
      loadExistingGrant: (ctx) => this.loadGrant(ctx),
      renderError: (ctx, out) => {
        ctx.redirect(
          `/problema-no-login?codigo=${encodeURIComponent(out.error)}`,
        );
      },
    };
  }

  /**
   * Chamado no login, na renovação e no `userinfo`: usuário inativo ou sem o
   * sistema liberado não existe para a aplicação.
   */
  private async findAccount(ctx: KoaContextWithOIDC, sub: string) {
    const clientId = ctx.oidc.client?.clientId;
    const user = await this.users.findActiveById(sub);
    if (!user || !clientId) return undefined;
    if (!(await this.systems.isReleasedFor(user, clientId))) return undefined;
    return {
      accountId: user.id,
      claims: () => ({
        sub: user.id,
        name: user.name,
        preferred_username: user.username ?? undefined,
        updated_at: Math.floor(user.updatedAt.getTime() / 1000),
        email: user.email,
        // A Central não confere a posse do e-mail.
        email_verified: false,
      }),
    };
  }

  private async loadGrant(ctx: KoaContextWithOIDC) {
    const { client, session, provider } = ctx.oidc;
    if (!client || !session?.accountId) return undefined;
    const existing = session.grantIdFor(client.clientId);
    const found = existing ? await provider.Grant.find(existing) : undefined;
    if (found) return found;

    const grant = new provider.Grant({
      clientId: client.clientId,
      accountId: session.accountId,
    });
    grant.addOIDCScope('openid profile email');
    await grant.save();
    return grant;
  }

  /**
   * "Sair" numa aplicação: encerra a Central e todas as aplicações abertas neste
   * navegador. Só com o `id_token_hint` de quem está logado aqui; sem ele, um
   * site qualquer poderia deslogar a pessoa, então ela só volta ao portal.
   */
  private async signOut(ctx: KoaContextWithOIDC): Promise<void> {
    const { entities, session, provider } = ctx.oidc;
    const hint = entities.IdTokenHint?.payload;
    const central = centralSessionId(ctx.req);
    if (!session || !central || !hint || hint.sub !== session.accountId) {
      ctx.redirect('/');
      return;
    }

    await this.central.end(central);
    await this.access.changed();
    await session.destroy();
    ctx.cookies.set(provider.cookieName('session'), null, { signed: true });
    ctx.append('Set-Cookie', CLEAR_SESSION_COOKIE);

    this.returnFromSignOut(ctx);
  }

  /** Volta à aplicação, no endereço de saída do cadastro dela, ou ao portal. */
  private returnFromSignOut(ctx: KoaContextWithOIDC): void {
    const { params } = ctx.oidc;
    // A biblioteca só deixa chegar aqui um endereço do cadastro da aplicação.
    const target = params?.post_logout_redirect_uri as string | undefined;
    const back = new URL(target ?? '/', this.issuer);
    if (target && typeof params?.state === 'string') {
      back.searchParams.set('state', params.state);
    }
    ctx.redirect(back.href);
  }
}
