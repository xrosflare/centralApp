import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { AccessChanges } from '../access/access-changes.js';
import {
  isPgError,
  pgConstraint,
  PG_FOREIGN_KEY_VIOLATION,
  PG_UNIQUE_VIOLATION,
} from '../database/pg-errors.js';
import { System } from '../systems/system.entity.js';
import { User, type UserRole } from './user.entity.js';
import { toUserResponse, type UserResponse } from './user.response.js';
import type { CreateUserDto, UpdateUserDto } from './users.schemas.js';

export interface UserCredentials {
  user: User;
  passwordHash: string;
}

/** Conta fixa criada pelo seed (sem as regras de força de senha da API). */
export interface SeedUser {
  name: string;
  username: string;
  email: string;
  password: string;
  role: UserRole;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly passwordHasher: PasswordHasher,
    private readonly access: AccessChanges,
  ) {}

  // ---------------------------------------------------------------------------
  // Usados pela autenticação
  // ---------------------------------------------------------------------------

  /** Usuário ativo pelo id (carregado a cada requisição autenticada). */
  findActiveById(id: string): Promise<User | null> {
    return this.users.findOneBy({ id, isActive: true });
  }

  /**
   * Usuário e hash da senha pelo nome de usuário ou e-mail (o nome de usuário
   * não aceita "@", então os dois nunca se confundem). O hash só sai daqui
   * para a verificação do login.
   */
  async findCredentialsByLogin(login: string): Promise<UserCredentials | null> {
    const found = await this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :login OR user.username = :login', {
        login: login.trim().toLowerCase(),
      })
      .getOne();
    if (!found) return null;
    const { passwordHash, ...user } = found;
    return { user: user as User, passwordHash };
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.users.update({ id }, { passwordHash });
  }

  /** Dos ids recebidos, os que não têm mais conta. Uma conta desativada ainda existe. */
  async findMissing(ids: string[]): Promise<string[]> {
    const found = await this.users.find({
      select: { id: true },
      where: { id: In(ids) },
    });
    const existing = new Set(found.map(({ id }) => id));
    return unique(ids).filter((id) => !existing.has(id));
  }

  count(): Promise<number> {
    return this.users.count();
  }

  /**
   * Garante que a conta de seed exista com as credenciais definidas: cria se
   * faltar; se existir (pelo nome de usuário ou e-mail), restaura usuário,
   * e-mail, papel, ativação e senha. Não aplica as regras de força de senha.
   */
  async ensureSeedUser(
    seed: SeedUser,
  ): Promise<'created' | 'updated' | 'unchanged'> {
    const found = await this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.username = :username OR user.email = :email', {
        username: seed.username,
        email: seed.email,
      })
      .getOne();

    if (!found) {
      await this.runWrite(async () => {
        await this.users.insert({
          name: seed.name,
          username: seed.username,
          email: seed.email,
          passwordHash: await this.passwordHasher.hash(seed.password),
          role: seed.role,
          isActive: true,
        });
      });
      return 'created';
    }

    const changes: Partial<User> = {};
    if (found.username !== seed.username) changes.username = seed.username;
    if (found.email !== seed.email) changes.email = seed.email;
    if (found.role !== seed.role) changes.role = seed.role;
    if (!found.isActive) changes.isActive = true;
    if (
      !(await this.passwordHasher.verify(seed.password, found.passwordHash))
    ) {
      changes.passwordHash = await this.passwordHasher.hash(seed.password);
    }
    if (Object.keys(changes).length === 0) return 'unchanged';

    await this.runWrite(() => this.users.update({ id: found.id }, changes));
    return 'updated';
  }

  // ---------------------------------------------------------------------------
  // CRUD (administração)
  // ---------------------------------------------------------------------------

  async findAll(): Promise<UserResponse[]> {
    const users = await this.users.find({
      relations: { systems: true },
      order: { name: 'ASC', systems: { name: 'ASC' } },
    });
    return users.map(toUserResponse);
  }

  async findOne(id: string): Promise<UserResponse> {
    const user = await this.users.findOne({
      where: { id },
      relations: { systems: true },
      order: { systems: { name: 'ASC' } },
    });
    if (!user) throw new NotFoundException('Usuário não encontrado');
    return toUserResponse(user);
  }

  async create(dto: CreateUserDto): Promise<UserResponse> {
    const passwordHash = await this.passwordHasher.hash(dto.password);
    const systemIds = unique(dto.systemIds ?? []);

    const id = await this.runWrite((manager) =>
      manager.transaction(async (tx) => {
        await assertSystemsExist(tx, systemIds);
        const user = await tx.save(
          tx.create(User, {
            name: dto.name,
            username: dto.username ?? null,
            email: dto.email,
            passwordHash,
            role: dto.role ?? 'user',
            isActive: dto.isActive ?? true,
          }),
        );
        if (systemIds.length) {
          await tx
            .createQueryBuilder()
            .relation(User, 'systems')
            .of(user.id)
            .add(systemIds);
        }
        return user.id;
      }),
    );
    return this.findOne(id);
  }

  async update(
    id: string,
    dto: UpdateUserDto,
    actorId: string,
  ): Promise<UserResponse> {
    if (id === actorId) {
      if (dto.role !== undefined && dto.role !== 'admin') {
        throw new BadRequestException(
          'Você não pode remover o seu próprio acesso de administrador',
        );
      }
      if (dto.isActive === false) {
        throw new BadRequestException(
          'Você não pode desativar o seu próprio usuário',
        );
      }
    }

    const { password, ...fields } = dto;
    const changes: Partial<User> = { ...fields };
    if (password)
      changes.passwordHash = await this.passwordHasher.hash(password);

    if (Object.keys(changes).length > 0) {
      // UPDATE ... WHERE id: não recria o usuário se ele foi excluído no meio do caminho.
      const { affected } = await this.runWrite(() =>
        this.users.update({ id }, changes),
      );
      if (!affected) throw new NotFoundException('Usuário não encontrado');
      // Desativar ou rebaixar derruba, na hora, as aplicações abertas.
      await this.access.changed();
    }
    return this.findOne(id);
  }

  async remove(id: string, actorId: string): Promise<void> {
    if (id === actorId) {
      throw new BadRequestException(
        'Você não pode excluir o seu próprio usuário',
      );
    }
    const { affected } = await this.users.delete({ id });
    if (!affected) throw new NotFoundException('Usuário não encontrado');
    await this.access.changed();
  }

  /** Substitui a lista de sistemas que o usuário pode acessar. */
  async setSystems(id: string, systemIds: string[]): Promise<UserResponse> {
    const wanted = unique(systemIds);

    await this.runWrite((manager) =>
      manager.transaction(async (tx) => {
        if (!(await tx.existsBy(User, { id }))) {
          throw new NotFoundException('Usuário não encontrado');
        }
        await assertSystemsExist(tx, wanted);

        const relation = tx
          .createQueryBuilder()
          .relation(User, 'systems')
          .of(id);
        const current = (await relation.loadMany<System>()).map(
          (system) => system.id,
        );
        const toAdd = wanted.filter((systemId) => !current.includes(systemId));
        const toRemove = current.filter(
          (systemId) => !wanted.includes(systemId),
        );
        await relation.addAndRemove(toAdd, toRemove);
      }),
    );
    // Quem perdeu o acesso a um sistema sai dele na hora.
    await this.access.changed();
    return this.findOne(id);
  }

  /** Converte violações de constraint do banco em respostas HTTP adequadas. */
  private async runWrite<T>(
    write: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    try {
      return await write(this.dataSource.manager);
    } catch (error) {
      if (isPgError(error, PG_UNIQUE_VIOLATION)) {
        throw new ConflictException(
          pgConstraint(error) === 'uq_users_username'
            ? 'Já existe um usuário com esse nome de usuário'
            : 'Já existe um usuário com esse e-mail',
        );
      }
      if (isPgError(error, PG_FOREIGN_KEY_VIOLATION)) {
        throw new BadRequestException(
          'Um ou mais apps informados não existem',
        );
      }
      throw error;
    }
  }
}

function unique(ids: string[]): string[] {
  return [...new Set(ids)];
}

async function assertSystemsExist(
  manager: EntityManager,
  ids: string[],
): Promise<void> {
  if (ids.length === 0) return;
  const found = await manager.countBy(System, { id: In(ids) });
  if (found !== ids.length) {
    throw new BadRequestException('Um ou mais apps informados não existem');
  }
}
