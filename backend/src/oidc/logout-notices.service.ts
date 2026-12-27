import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { AccessChanges, type AccessChange } from '../access/access-changes.js';
import { OidcProviderService } from './oidc-provider.service.js';
import { OidcStore, type EndedLogin } from './oidc.store.js';

/** De quanto em quanto tempo procura sessões que venceram sem ninguém sair. */
const SWEEP_INTERVAL_MS = 60_000;

/** O `backchannelLogout` do `oidc-provider`, que os tipos dele não descrevem. */
interface NotifiableClient {
  backchannelLogoutUri?: string;
  backchannelLogout(sub: string, sid: string): Promise<void>;
}

/**
 * Avisa as aplicações integradas que uma sessão acabou (back-channel logout).
 * Roda a cada mudança de sessão, usuário ou acesso e, para as sessões que
 * simplesmente venceram, uma vez por minuto.
 */
@Injectable()
export class LogoutNotices
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger('LoginUnico');
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly store: OidcStore,
    private readonly oidc: OidcProviderService,
    access: AccessChanges,
  ) {
    access.listen((change) => this.send(change));
  }

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.sweep(), SWEEP_INTERVAL_MS);
    this.timer.unref();
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
  }

  /**
   * Encerra o que perdeu a validade e avisa cada aplicação. Nunca falha: a
   * mudança de quem chamou já foi gravada, e um aviso perdido é coberto pela
   * revalidação que a aplicação faz a cada 5 minutos.
   */
  async send(change: AccessChange = {}): Promise<void> {
    try {
      const ended = await this.store.takeEnded();
      const revoked = await this.store.takeRevoked(change.closing);
      await Promise.all(
        [...ended, ...revoked].map((login) => this.notify(login)),
      );
    } catch (error) {
      this.logger.error('Não foi possível conferir as sessões abertas', error);
    }
  }

  private async sweep(): Promise<void> {
    await this.send();
    try {
      await this.store.purgeExpired();
      await this.oidc.refreshKeys();
    } catch (error) {
      this.logger.error('A manutenção do login único falhou', error);
    }
  }

  private async notify({ userId, clientId, sid }: EndedLogin): Promise<void> {
    try {
      const client = (await this.oidc.provider.Client.find(clientId)) as
        NotifiableClient | undefined;
      if (!client?.backchannelLogoutUri) return;
      await client.backchannelLogout(userId, sid);
    } catch (error) {
      this.logger.warn(
        `"${clientId}" não recebeu o aviso de saída (${(error as Error).message}); a sessão dele cai na próxima revalidação`,
      );
    }
  }
}
