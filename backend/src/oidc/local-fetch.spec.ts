import { localFetch } from './local-fetch.js';

const guard = { nome: 'proteção contra endereços internos' };

function call(url: string, gateway?: string) {
  const send = vi.fn().mockResolvedValue(new Response());
  void localFetch(gateway, send)(url, {
    method: 'POST',
    dispatcher: guard,
  } as RequestInit);
  return send.mock.calls[0] as [string, RequestInit & { dispatcher?: unknown }];
}

describe('localFetch', () => {
  it('leva o localhost para o nome do computador, sem mudar porta nem caminho', () => {
    const [url, options] = call(
      'http://localhost:8090/api/auth/aviso?a=1',
      'host.docker.internal',
    );

    expect(url).toBe('http://host.docker.internal:8090/api/auth/aviso?a=1');
    expect(options.method).toBe('POST');
    expect(options).not.toHaveProperty('dispatcher');
  });

  it('fora do Docker, chama o próprio localhost', () => {
    expect(call('http://localhost:8090/x')[0]).toBe('http://localhost:8090/x');
  });

  it.each(['https://agenda.exemplo.com/x', 'http://10.0.0.5/x'])(
    'mantém a proteção contra endereços internos em %s',
    (address) => {
      const [url, options] = call(address, 'host.docker.internal');

      expect(url).toBe(address);
      expect(options.dispatcher).toBe(guard);
    },
  );
});
