import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import type { User } from '../users/user.entity.js';
import type { UserCredentials } from '../users/users.service.js';
import {
  AuthService,
  INVALID_CREDENTIALS,
  SIGNUP_DISABLED,
} from './auth.service.js';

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

function setup(
  found: UserCredentials | null,
  passwordMatches: boolean,
  { signupEnabled = false } = {},
) {
  const users = {
    findCredentialsByLogin: vi.fn().mockResolvedValue(found),
    updatePasswordHash: vi.fn().mockResolvedValue(undefined),
    create: vi
      .fn()
      .mockResolvedValue({ ...anaData, username: 'ana', systems: [] }),
  };
  const passwordHasher = {
    verify: vi.fn().mockResolvedValue(passwordMatches),
    hash: vi.fn().mockResolvedValue('novo-hash'),
    needsRehash: vi.fn().mockReturnValue(false),
  };
  const signIn = {
    signIn: vi.fn().mockResolvedValue({ cookie: '__Host-central_sid=x' }),
    signOut: vi.fn().mockResolvedValue(true),
  };
  const config = {
    get: vi.fn((key: string) =>
      key === 'SIGNUP_ENABLED' ? signupEnabled : undefined,
    ),
  };
  const access = { changed: vi.fn().mockResolvedValue(undefined) };
  const service = new AuthService(
    users as never,
    passwordHasher as never,
    signIn as never,
    config as never,
    access as never,
  );
  return { service, users, passwordHasher, signIn, access };
}

describe('AuthService.login', () => {
  it('verifica um hash mesmo quando o login não existe (sem vazar quais logins existem)', async () => {
    const { service, passwordHasher, signIn } = setup(null, false);

    await expect(
      service.login('ninguem@example.com', 'qualquer'),
    ).rejects.toThrow(new UnauthorizedException(INVALID_CREDENTIALS));
    expect(passwordHasher.verify).toHaveBeenCalledWith('qualquer', undefined);
    expect(signIn.signIn).not.toHaveBeenCalled();
  });

  it('recusa senha errada com a mesma mensagem', async () => {
    const { service, signIn } = setup(
      { user: ana, passwordHash: 'hash' },
      false,
    );

    await expect(service.login(ana.email, 'errada')).rejects.toThrow(
      INVALID_CREDENTIALS,
    );
    expect(signIn.signIn).not.toHaveBeenCalled();
  });

  it('recusa usuário inativo mesmo com a senha certa', async () => {
    const inactive = { ...anaData, isActive: false } as User;
    const { service, signIn } = setup(
      { user: inactive, passwordHash: 'hash' },
      true,
    );

    await expect(service.login(ana.email, 'certa')).rejects.toThrow(
      INVALID_CREDENTIALS,
    );
    expect(signIn.signIn).not.toHaveBeenCalled();
  });

  it('abre a sessão no cookie e devolve só o usuário, sem o hash da senha', async () => {
    const { service, signIn } = setup(
      { user: ana, passwordHash: 'hash' },
      true,
    );

    const result = await service.login(ana.email, 'certa');

    expect(signIn.signIn).toHaveBeenCalledWith(ana.id, { method: 'password' });
    expect(result).toEqual({
      user: expect.objectContaining({
        id: ana.id,
        email: ana.email,
        role: 'user',
      }),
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

describe('AuthService.signup', () => {
  const dto = {
    name: 'Ana Souza',
    username: 'ana',
    email: 'ana@example.com',
    password: 'senhaForte123',
  };

  it('recusa com 403 quando o cadastro está desativado', async () => {
    const { service, users, signIn } = setup(null, false);

    await expect(service.signup(dto)).rejects.toThrow(
      new ForbiddenException(SIGNUP_DISABLED),
    );
    expect(users.create).not.toHaveBeenCalled();
    expect(signIn.signIn).not.toHaveBeenCalled();
  });

  it('cria sempre um usuário comum e ativo, e já abre a sessão', async () => {
    const { service, users, signIn } = setup(null, false, {
      signupEnabled: true,
    });

    const result = await service.signup(dto);

    expect(users.create).toHaveBeenCalledWith({
      ...dto,
      role: 'user',
      isActive: true,
    });
    expect(signIn.signIn).toHaveBeenCalledWith(ana.id, { method: 'password' });
    expect(result).toEqual({
      user: expect.objectContaining({
        id: ana.id,
        username: 'ana',
        role: 'user',
      }),
    });
  });

  it('não abre sessão quando o usuário ou e-mail já existe', async () => {
    const { service, users, signIn } = setup(null, false, {
      signupEnabled: true,
    });
    users.create.mockRejectedValue(
      new ConflictException('Já existe um usuário com esse nome de usuário'),
    );

    await expect(service.signup(dto)).rejects.toThrow(ConflictException);
    expect(signIn.signIn).not.toHaveBeenCalled();
  });
});

describe('AuthService.logout', () => {
  it('encerra a sessão deste navegador', async () => {
    const { service, signIn } = setup(null, false);

    await service.logout();

    expect(signIn.signOut).toHaveBeenCalledTimes(1);
  });

  it('avisa as aplicações integradas só depois de encerrar a sessão', async () => {
    const { service, signIn, access } = setup(null, false);

    await service.logout();

    expect(access.changed).toHaveBeenCalledTimes(1);
    expect(signIn.signOut.mock.invocationCallOrder[0]).toBeLessThan(
      access.changed.mock.invocationCallOrder[0],
    );
  });

  it('não falha quando o navegador já estava sem sessão', async () => {
    const { service, signIn } = setup(null, false);
    signIn.signOut.mockResolvedValue(false);

    await expect(service.logout()).resolves.toBeUndefined();
  });
});

describe('AuthService.options', () => {
  it('informa se o cadastro está aberto', () => {
    expect(setup(null, false).service.options()).toEqual({
      signupEnabled: false,
    });
    expect(
      setup(null, false, { signupEnabled: true }).service.options(),
    ).toEqual({ signupEnabled: true });
  });
});
