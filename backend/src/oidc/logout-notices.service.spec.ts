import { AccessChanges } from '../access/access-changes.js';
import { LogoutNotices } from './logout-notices.service.js';

const login = { userId: 'ana', clientId: 'agenda', sid: 'sid-1' };

function setup({ ended = [login], revoked = [] as (typeof login)[] } = {}) {
  const store = {
    takeEnded: vi.fn().mockResolvedValue(ended),
    takeRevoked: vi.fn().mockResolvedValue(revoked),
  };
  const backchannelLogout = vi.fn().mockResolvedValue(undefined);
  const find = vi.fn().mockResolvedValue({
    backchannelLogoutUri: 'http://localhost/aviso',
    backchannelLogout,
  });
  const access = new AccessChanges();
  const notices = new LogoutNotices(
    store as never,
    { provider: { Client: { find } } } as never,
    access,
  );
  vi.spyOn(notices['logger'], 'warn').mockImplementation(() => {});
  vi.spyOn(notices['logger'], 'error').mockImplementation(() => {});
  return { access, notices, store, backchannelLogout, find };
}

describe('LogoutNotices', () => {
  it('a cada mudança de acesso, avisa a aplicação com o usuário e a sessão', async () => {
    const { access, backchannelLogout, store } = setup();

    await access.changed({ closing: 'agenda' });

    expect(store.takeRevoked).toHaveBeenCalledWith('agenda');
    expect(backchannelLogout).toHaveBeenCalledExactlyOnceWith('ana', 'sid-1');
  });

  it('uma aplicação fora do ar não impede o aviso das outras nem a mudança', async () => {
    const { access, backchannelLogout } = setup({
      revoked: [{ ...login, clientId: 'notas', sid: 'sid-2' }],
    });
    backchannelLogout.mockRejectedValueOnce(new Error('fora do ar'));

    await expect(access.changed()).resolves.toBeUndefined();

    expect(backchannelLogout).toHaveBeenCalledTimes(2);
  });

  it('banco fora do ar não desfaz a mudança de quem chamou', async () => {
    const { access, store } = setup();
    store.takeEnded.mockRejectedValue(new Error('sem banco'));

    await expect(access.changed()).resolves.toBeUndefined();
  });

  it('sistema sem endereço de aviso é ignorado', async () => {
    const { access, find } = setup();
    find.mockResolvedValue(undefined);

    await expect(access.changed()).resolves.toBeUndefined();
  });
});
