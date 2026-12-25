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
import type { UserResponse } from './user.response.js';
import {
  createUserSchema,
  setUserSystemsSchema,
  updateUserSchema,
  type CreateUserDto,
  type SetUserSystemsDto,
  type UpdateUserDto,
} from './users.schemas.js';
import { UsersService } from './users.service.js';

/** CRUD de usuários: apenas administradores. */
@Can(AdminPolicy, 'manage')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  findAll(): Promise<UserResponse[]> {
    return this.users.findAll();
  }

  @Get(':id')
  findOne(@Param('id', { schema: idParam }) id: string): Promise<UserResponse> {
    return this.users.findOne(id);
  }

  @Post()
  create(
    @Body({ schema: createUserSchema }) body: CreateUserDto,
  ): Promise<UserResponse> {
    return this.users.create(body);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idParam }) id: string,
    @Body({ schema: updateUserSchema }) body: UpdateUserDto,
    @CurrentUser('id') actorId: string,
  ): Promise<UserResponse> {
    return this.users.update(id, body, actorId);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('id', { schema: idParam }) id: string,
    @CurrentUser('id') actorId: string,
  ): Promise<void> {
    return this.users.remove(id, actorId);
  }

  /** Define quais sistemas o usuário pode acessar (substitui a lista atual). */
  @Put(':id/systems')
  setSystems(
    @Param('id', { schema: idParam }) id: string,
    @Body({ schema: setUserSystemsSchema }) body: SetUserSystemsDto,
  ): Promise<UserResponse> {
    return this.users.setSystems(id, body.systemIds);
  }
}
