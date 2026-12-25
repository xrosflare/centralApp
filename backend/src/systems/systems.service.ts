import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { FindOptionsWhere } from 'typeorm';
import { Repository } from 'typeorm';
import { isPgError, PG_UNIQUE_VIOLATION } from '../database/pg-errors.js';
import type { User } from '../users/user.entity.js';
import { System } from './system.entity.js';
import { toSystemResponse, type SystemResponse } from './system.response.js';
import type { CreateSystemDto, UpdateSystemDto } from './systems.schemas.js';

@Injectable()
export class SystemsService {
  constructor(
    @InjectRepository(System) private readonly systems: Repository<System>,
  ) {}

  /** Todos os sistemas, inclusive inativos (visão de administração). */
  async findAll(): Promise<SystemResponse[]> {
    const systems = await this.systems.find({ order: { name: 'ASC' } });
    return systems.map(toSystemResponse);
  }

  /**
   * Sistemas ativos que o usuário pode acessar: o administrador vê todos,
   * os demais apenas os vinculados a ele.
   */
  async findForUser(user: User): Promise<SystemResponse[]> {
    const where: FindOptionsWhere<System> =
      user.role === 'admin'
        ? { isActive: true }
        : { isActive: true, users: { id: user.id } };
    const systems = await this.systems.find({ where, order: { name: 'ASC' } });
    return systems.map(toSystemResponse);
  }

  async findOne(id: string): Promise<SystemResponse> {
    const system = await this.systems.findOneBy({ id });
    if (!system) throw new NotFoundException('Sistema não encontrado');
    return toSystemResponse(system);
  }

  async create(dto: CreateSystemDto): Promise<SystemResponse> {
    try {
      const system = await this.systems.save(
        this.systems.create({
          name: dto.name,
          description: dto.description ?? null,
          url: dto.url,
          iconUrl: dto.iconUrl ?? null,
          isActive: dto.isActive ?? true,
        }),
      );
      return toSystemResponse(system);
    } catch (error) {
      throw this.mapWriteError(error);
    }
  }

  async update(id: string, dto: UpdateSystemDto): Promise<SystemResponse> {
    if (Object.keys(dto).length > 0) {
      // UPDATE ... WHERE id: não recria o registro se ele foi excluído no meio do caminho.
      let affected: number | undefined;
      try {
        ({ affected } = await this.systems.update({ id }, dto));
      } catch (error) {
        throw this.mapWriteError(error);
      }
      if (!affected) throw new NotFoundException('Sistema não encontrado');
    }
    return this.findOne(id);
  }

  async remove(id: string): Promise<void> {
    const { affected } = await this.systems.delete({ id });
    if (!affected) throw new NotFoundException('Sistema não encontrado');
  }

  private mapWriteError(error: unknown): unknown {
    if (isPgError(error, PG_UNIQUE_VIOLATION)) {
      return new ConflictException('Já existe um sistema com esse nome');
    }
    return error;
  }
}
