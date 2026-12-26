import { sha256 } from '../common/secrets.js';
import { centralSessionId } from './central-sessions.service.js';

const request = (cookie?: string) => ({ headers: { cookie } });

describe('centralSessionId', () => {
  it('acha o cookie da Central entre os de outras aplicações do localhost', () => {
    expect(
      centralSessionId(
        request('__Host-habits_sid=x; __Host-central_sid=abc; tema=escuro'),
      ),
    ).toBe(sha256('abc'));
  });

  it.each([undefined, '', '__Host-habits_sid=abc', 'x__Host-central_sid=abc'])(
    'sem o cookie (%s), não há sessão',
    (cookie) => {
      expect(centralSessionId(request(cookie))).toBeNull();
    },
  );

  it('fora de uma requisição, não há sessão', () => {
    expect(centralSessionId(undefined)).toBeNull();
  });
});
