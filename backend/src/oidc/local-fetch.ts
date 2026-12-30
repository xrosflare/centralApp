import { LOOPBACK_HOSTS } from '../config/env.js';

type Fetch = (url: string, options: RequestInit) => Promise<Response>;

interface LocalFetchOptions {
  gateway?: string;
  lanHost?: string;
  trustLocalCa?: () => void;
}

/**
 * `fetch` usado para chamar as aplicações integradas (o aviso de saída).
 *
 * O `oidc-provider` recusa endereços de redes internas, para que um cadastro
 * malicioso não o faça chamar serviços internos. Isso continua valendo, menos
 * para `localhost`: ali moram as aplicações desta mesma máquina, e só o
 * administrador cadastra endereços. Dentro de um container, `localhost` é ele
 * próprio; o `gateway` (LOCALHOST_GATEWAY) é o nome que leva ao computador.
 *
 * O mesmo vale para o IP deste computador na rede local (LAN_HOST), e só para ele:
 * os outros aparelhos da rede continuam recusados. Ali a chamada é https, e
 * `trustLocalCa` faz o Node aceitar o certificado.
 */
export function localFetch(
  { gateway, lanHost, trustLocalCa }: LocalFetchOptions = {},
  send: Fetch = fetch,
): Fetch {
  return (url, options) => {
    const target = new URL(url);
    const loopback = LOOPBACK_HOSTS.has(target.hostname);
    const lan = lanHost !== undefined && target.hostname === lanHost;
    if (!loopback && !lan) return send(url, options);
    if (lan) trustLocalCa?.();

    const { dispatcher: _guard, ...init } = options as RequestInit & {
      dispatcher?: unknown;
    };
    if (gateway && loopback) target.hostname = gateway;
    return send(target.href, init);
  };
}
