import { BadRequestException } from '@nestjs/common';
import { UsersService } from './users.service.js';

const ADMIN_ID = '0b8f9a52-3c1d-4e6f-8a7b-9c0d1e2f3a4b';

describe('UsersService: proteção do próprio administrador', () => {
  const repository = { update: vi.fn(), delete: vi.fn() };
  const service = new UsersService(
    repository as never,
    {} as never,
    {} as never,
    { changed: vi.fn() } as never,
  );

  beforeEach(() => vi.clearAllMocks());

  it('impede remover o próprio acesso de administrador', async () => {
    await expect(
      service.update(ADMIN_ID, { role: 'user' }, ADMIN_ID),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('impede desativar o próprio usuário', async () => {
    await expect(
      service.update(ADMIN_ID, { isActive: false }, ADMIN_ID),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('impede excluir o próprio usuário', async () => {
    await expect(service.remove(ADMIN_ID, ADMIN_ID)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(repository.delete).not.toHaveBeenCalled();
  });
});
