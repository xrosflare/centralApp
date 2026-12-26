import { LOOPBACK_HOSTS } from '../config/env.js';

type Fetch = (url: string, options: RequestInit) => Promise<Response>;

/**
 * `fetch` usado para chamar as aplicações integradas (o aviso de saída).
 *
 * O `oidc-provider` recusa endereços de redes internas, para que um cadastro
 * malicioso não o faça chamar serviços internos. Isso continua valendo, menos
 * para `localhost`: ali moram as aplicações desta mesma máquina, e só o
 * administrador cadastra endereços. Dentro de um container, `localhost` é ele
 * próprio; o `gateway` (LOCALHOST_GATEWAY) é o nome que leva ao computador.
 */
export function localFetch(gateway?: string, send: Fetch = fetch): Fetch {
  return (url, options) => {
    const target = new URL(url);
    if (!LOOPBACK_HOSTS.has(target.hostname)) return send(url, options);

    const { dispatcher: _guard, ...init } = options as RequestInit & {
      dispatcher?: unknown;
    };
    if (gateway) target.hostname = gateway;
    return send(target.href, init);
  };
}
