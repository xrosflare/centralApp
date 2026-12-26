import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { AdminPolicy } from '../auth/admin.policy.js';
import { idParam } from '../common/schemas.js';
import { User } from '../users/user.entity.js';
import type {
  AdminSystemResponse,
  IntegrationResult,
  SystemResponse,
} from './system.response.js';
import {
  createSystemSchema,
  integrationSchema,
  updateSystemSchema,
  type CreateSystemDto,
  type IntegrationDto,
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
  findAll(): Promise<AdminSystemResponse[]> {
    return this.systems.findAll();
  }

  @Get(':id')
  findOne(
    @Param('id', { schema: idParam }) id: string,
  ): Promise<AdminSystemResponse> {
    return this.systems.findOne(id);
  }

  @Post()
  create(
    @Body({ schema: createSystemSchema }) body: CreateSystemDto,
  ): Promise<AdminSystemResponse> {
    return this.systems.create(body);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idParam }) id: string,
    @Body({ schema: updateSystemSchema }) body: UpdateSystemDto,
  ): Promise<AdminSystemResponse> {
    return this.systems.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: idParam }) id: string): Promise<void> {
    return this.systems.remove(id);
  }

  /**
   * Liga o login único (e devolve as credenciais, uma única vez) ou muda os
   * endereços de um sistema já integrado.
   */
  @Put(':id/integration')
  setIntegration(
    @Param('id', { schema: idParam }) id: string,
    @Body({ schema: integrationSchema }) body: IntegrationDto,
  ): Promise<IntegrationResult> {
    return this.systems.setIntegration(id, body);
  }

  /** Troca o segredo: o anterior deixa de valer na hora. */
  @Post(':id/integration/secret')
  renewSecret(
    @Param('id', { schema: idParam }) id: string,
  ): Promise<IntegrationResult> {
    return this.systems.renewSecret(id);
  }

  /** Desliga o login único: o sistema volta a ser só um link. */
  @Delete(':id/integration')
  removeIntegration(
    @Param('id', { schema: idParam }) id: string,
  ): Promise<AdminSystemResponse> {
    return this.systems.removeIntegration(id);
  }
}
