import { UnauthorizedException } from '@nestjs/common';
import type { User } from '../users/user.entity.js';
import type { UserCredentials } from '../users/users.service.js';
import { AuthService, INVALID_CREDENTIALS } from './auth.service.js';

const anaData = {
  id: '3f1c2a4e-8b7d-4c1e-9a2b-1d2e3f4a5b6c',
  name: 'Ana Souza',
  email: 'ana@example.com',
  role: 'user' as const,
  isActive: true,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};
const ana = anaData as User;

function setup(found: UserCredentials | null, passwordMatches: boolean) {
  const users = {
    findCredentialsByEmail: vi.fn().mockResolvedValue(found),
    updatePasswordHash: vi.fn().mockResolvedValue(undefined),
  };
  const passwordHasher = {
    verify: vi.fn().mockResolvedValue(passwordMatches),
    hash: vi.fn().mockResolvedValue('novo-hash'),
    needsRehash: vi.fn().mockReturnValue(false),
  };
  const tokens = {
    issue: vi
      .fn()
      .mockResolvedValue({ accessToken: 'jwt-assinado', expiresIn: 28800 }),
  };
  const service = new AuthService(
    users as never,
    passwordHasher as never,
    tokens as never,
  );
  return { service, users, passwordHasher, tokens };
}

describe('AuthService.login', () => {
  it('verifica um hash mesmo quando o e-mail não existe (sem vazar quais e-mails existem)', async () => {
    const { service, passwordHasher, tokens } = setup(null, false);

    await expect(
      service.login('ninguem@example.com', 'qualquer'),
    ).rejects.toThrow(new UnauthorizedException(INVALID_CREDENTIALS));
    expect(passwordHasher.verify).toHaveBeenCalledWith('qualquer', undefined);
    expect(tokens.issue).not.toHaveBeenCalled();
  });

  it('recusa senha errada com a mesma mensagem', async () => {
    const { service, tokens } = setup(
      { user: ana, passwordHash: 'hash' },
      false,
    );

    await expect(service.login(ana.email, 'errada')).rejects.toThrow(
      INVALID_CREDENTIALS,
    );
    expect(tokens.issue).not.toHaveBeenCalled();
  });

  it('recusa usuário inativo mesmo com a senha certa', async () => {
    const inactive = { ...anaData, isActive: false } as User;
    const { service, tokens } = setup(
      { user: inactive, passwordHash: 'hash' },
      true,
    );

    await expect(service.login(ana.email, 'certa')).rejects.toThrow(
      INVALID_CREDENTIALS,
    );
    expect(tokens.issue).not.toHaveBeenCalled();
  });

  it('emite o token e devolve o usuário sem o hash da senha', async () => {
    const { service, tokens } = setup(
      { user: ana, passwordHash: 'hash' },
      true,
    );

    const result = await service.login(ana.email, 'certa');

    expect(tokens.issue).toHaveBeenCalledWith(ana.id, { method: 'password' });
    expect(result).toMatchObject({
      accessToken: 'jwt-assinado',
      tokenType: 'Bearer',
      expiresIn: 28800,
      user: { id: ana.id, email: ana.email, role: 'user' },
    });
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('atualiza o hash quando os parâmetros de custo mudaram', async () => {
    const { service, users, passwordHasher } = setup(
      { user: ana, passwordHash: 'hash-antigo' },
      true,
    );
    passwordHasher.needsRehash.mockReturnValue(true);

    await service.login(ana.email, 'certa');

    expect(users.updatePasswordHash).toHaveBeenCalledWith(ana.id, 'novo-hash');
  });
});
