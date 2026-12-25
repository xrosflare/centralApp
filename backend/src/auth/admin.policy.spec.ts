import type { User } from '../users/user.entity.js';
import { AdminPolicy } from './admin.policy.js';

describe('AdminPolicy', () => {
  const policy = new AdminPolicy();

  it('permite administradores', () => {
    expect(policy.manage({ role: 'admin' } as User)).toBe(true);
  });

  it('nega usuários comuns e visitantes', () => {
    expect(policy.manage({ role: 'user' } as User)).toBe(false);
    expect(policy.manage(null)).toBe(false);
  });
});
