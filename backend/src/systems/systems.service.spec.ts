import { ConflictException, NotFoundException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { sha256 } from '../common/secrets.js';
import type { User } from '../users/user.entity.js';
import type { System } from './system.entity.js';
import { clientIdFrom, SystemsService } from './systems.service.js';

const ID = '0b8f9a52-3c1d-4e6f-8a7b-9c0d1e2f3a4b';
const addresses = {
  redirectUris: ['http://localhost:8090/callback'],
  postLogoutRedirectUris: ['http://localhost:8090/saiu'],
  backchannelLogoutUri: 'http://localhost:8090/aviso',
};

const uniqueViolation = (constraint: string) =>
  new QueryFailedError('', [], {
    code: '23505',
    constraint,
  } as never);

function setup(changes: Partial<System> = {}, exists = true) {
  const system = {
    id: ID,
    name: 'Hábitos',
    clientId: null,
    redirectUris: [],
    postLogoutRedirectUris: [],
    backchannelLogoutUri: null,
    ...changes,
  } as System & { clientSecretHash?: string };
  const repository = {
    findOneBy: vi.fn(() =>
      Promise.resolve(exists ? Object.assign({}, system) : null),
    ),
    existsBy: vi.fn().mockResolvedValue(true),
    find: vi.fn().mockResolvedValue([system]),
    update: vi.fn((_where: unknown, values: Partial<System>) => {
      Object.assign(system, values);
      return Promise.resolve({ affected: 1 });
    }),
    delete: vi.fn().mockResolvedValue({ affected: 1 }),
  };
  const access = { changed: vi.fn().mockResolvedValue(undefined) };
  const service = new SystemsService(
    repository as never,
    access as never,
    { get: () => 'http://localhost:8080' } as never,
  );
  return { service, repository, access, system };
}

describe('SystemsService: login único', () => {
  it('ao ligar, gera o client_id pelo nome e mostra o segredo uma vez', async () => {
    const { service, system } = setup();

    const { credentials, system: saved } = await service.setIntegration(
      ID,
      addresses,
    );

    expect(credentials).toEqual({
      issuer: 'http://localhost:8080',
      clientId: 'habitos',
      clientSecret: expect.stringMatching(/^[\w-]{43}$/),
    });
    expect(system.clientSecretHash).toBe(sha256(credentials!.clientSecret));
    expect(saved.integration).toEqual({ clientId: 'habitos', ...addresses });
    expect(JSON.stringify(saved)).not.toContain(system.clientSecretHash);
  });

  it('mudar os endereços não troca o segredo', async () => {
    const { service, system } = setup({ clientId: 'habitos' });

    const result = await service.setIntegration(ID, addresses);

    expect(result.credentials).toBeNull();
    expect(result.system.integration?.redirectUris).toEqual(
      addresses.redirectUris,
    );
    expect(system).not.toHaveProperty('clientSecretHash');
  });

  it('client_id repetido ganha um final próprio', async () => {
    const { service, repository } = setup();
    repository.update.mockRejectedValueOnce(
      uniqueViolation('uq_systems_client_id'),
    );

    const { credentials } = await service.setIntegration(ID, addresses);

    expect(credentials?.clientId).toMatch(/^habitos-[0-9a-f]{6}$/);
  });

  it('gerar outro segredo troca o hash e mantém o client_id', async () => {
    const { service, system } = setup({ clientId: 'habitos' });

    const { credentials } = await service.renewSecret(ID);

    expect(credentials?.clientId).toBe('habitos');
    expect(system.clientSecretHash).toBe(sha256(credentials!.clientSecret));
  });

  it('não gera segredo para um sistema do tipo link', async () => {
    await expect(setup().service.renewSecret(ID)).rejects.toThrow(
      ConflictException,
    );
  });

  it('ao desligar, encerra as sessões antes de apagar o cadastro', async () => {
    const { service, repository, access } = setup({ clientId: 'habitos' });

    const system = await service.removeIntegration(ID);

    expect(access.changed).toHaveBeenCalledWith({ closing: 'habitos' });
    expect(access.changed.mock.invocationCallOrder[0]).toBeLessThan(
      repository.update.mock.invocationCallOrder[0],
    );
    expect(system.integration).toBeNull();
  });

  it('ao excluir o sistema, encerra as sessões antes', async () => {
    const { service, repository, access } = setup({ clientId: 'habitos' });

    await service.remove(ID);

    expect(access.changed.mock.invocationCallOrder[0]).toBeLessThan(
      repository.delete.mock.invocationCallOrder[0],
    );
  });

  it('sistema que não existe responde 404', async () => {
    const { service } = setup({}, false);

    await expect(service.setIntegration(ID, addresses)).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.removeIntegration(ID)).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.findOne(ID)).rejects.toThrow('App não encontrado');
  });

  it('o usuário comum só entra no que foi liberado; o admin, em tudo que está ativo', async () => {
    const { service, repository } = setup();

    await service.isReleasedFor({ id: 'ana', role: 'user' } as User, 'habitos');
    await service.isReleasedFor({ id: 'eu', role: 'admin' } as User, 'habitos');

    expect(repository.existsBy.mock.calls).toEqual([
      [{ isActive: true, users: { id: 'ana' }, clientId: 'habitos' }],
      [{ isActive: true, clientId: 'habitos' }],
    ]);
  });

  it('a lista do portal não mostra os dados do login único', async () => {
    const { service } = setup({ clientId: 'habitos' });

    const [system] = await service.findForUser({ role: 'admin' } as User);

    expect(system).not.toHaveProperty('integration');
  });
});

describe('clientIdFrom', () => {
  it.each([
    ['Hábitos', 'habitos'],
    ['Gestão de Projetos', 'gestao-de-projetos'],
    ['  R&D / Vendas!  ', 'r-d-vendas'],
    ['日本', 'sistema'],
    ['a'.repeat(60), 'a'.repeat(40)],
  ])('%s → %s', (name, expected) => {
    expect(clientIdFrom(name)).toBe(expected);
  });
});
