import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { AdminPolicy } from '../auth/admin.policy.js';
import { idParam } from '../common/schemas.js';
import { User } from '../users/user.entity.js';
import type { SystemResponse } from './system.response.js';
import {
  createSystemSchema,
  updateSystemSchema,
  type CreateSystemDto,
  type UpdateSystemDto,
} from './systems.schemas.js';
import { SystemsService } from './systems.service.js';

/** CRUD de sistemas: apenas administradores, exceto `GET /systems/mine`. */
@Can(AdminPolicy, 'manage')
@Controller('systems')
export class SystemsController {
  constructor(private readonly systems: SystemsService) {}

  /** Sistemas que o usuário logado pode acessar (tela inicial). Declarada antes de `:id`. */
  @Can.Anyone()
  @Get('mine')
  mine(@CurrentUser() user: User): Promise<SystemResponse[]> {
    return this.systems.findForUser(user);
  }

  @Get()
  findAll(): Promise<SystemResponse[]> {
    return this.systems.findAll();
  }

  @Get(':id')
  findOne(
    @Param('id', { schema: idParam }) id: string,
  ): Promise<SystemResponse> {
    return this.systems.findOne(id);
  }

  @Post()
  create(
    @Body({ schema: createSystemSchema }) body: CreateSystemDto,
  ): Promise<SystemResponse> {
    return this.systems.create(body);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idParam }) id: string,
    @Body({ schema: updateSystemSchema }) body: UpdateSystemDto,
  ): Promise<SystemResponse> {
    return this.systems.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: idParam }) id: string): Promise<void> {
    return this.systems.remove(id);
  }
}
