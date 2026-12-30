import { localFetch } from './local-fetch.js';

const guard = { nome: 'proteção contra endereços internos' };

function call(url: string, options: Parameters<typeof localFetch>[0] = {}) {
  const send = vi.fn().mockResolvedValue(new Response());
  void localFetch(options, send)(url, {
    method: 'POST',
    dispatcher: guard,
  } as RequestInit);
  return send.mock.calls[0] as [string, RequestInit & { dispatcher?: unknown }];
}

describe('localFetch', () => {
  it('leva o localhost para o nome do computador, sem mudar porta nem caminho', () => {
    const [url, options] = call('http://localhost:8090/api/auth/aviso?a=1', {
      gateway: 'host.docker.internal',
    });

    expect(url).toBe('http://host.docker.internal:8090/api/auth/aviso?a=1');
    expect(options.method).toBe('POST');
    expect(options).not.toHaveProperty('dispatcher');
  });

  it('fora do Docker, chama o próprio localhost', () => {
    expect(call('http://localhost:8090/x')[0]).toBe('http://localhost:8090/x');
  });

  it('chama o IP deste computador na rede local, confiando antes no certificado', () => {
    const trustLocalCa = vi.fn();
    const [url, options] = call('https://192.168.0.10:8453/api/auth/aviso', {
      gateway: 'host.docker.internal',
      lanHost: '192.168.0.10',
      trustLocalCa,
    });

    expect(url).toBe('https://192.168.0.10:8453/api/auth/aviso');
    expect(options).not.toHaveProperty('dispatcher');
    expect(trustLocalCa).toHaveBeenCalledOnce();
  });

  it.each([
    'https://agenda.exemplo.com/x',
    'http://10.0.0.5/x',
    'https://192.168.0.11:8453/x',
  ])('mantém a proteção contra endereços internos em %s', (address) => {
    const trustLocalCa = vi.fn();
    const [url, options] = call(address, {
      gateway: 'host.docker.internal',
      lanHost: '192.168.0.10',
      trustLocalCa,
    });

    expect(url).toBe(address);
    expect(options.dispatcher).toBe(guard);
    expect(trustLocalCa).not.toHaveBeenCalled();
  });
});
