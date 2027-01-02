import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { UsersService } from '../users/users.service.js';
import {
  missingAccountsSchema,
  type MissingAccountsDto,
} from './accounts.schemas.js';
import { ClientGuard } from './client.guard.js';

/** O que um app integrado pergunta à Central sem ninguém logado (INTEGRACAO.md). */
@Controller('oidc/accounts')
export class AccountsController {
  constructor(private readonly users: UsersService) {}

  /**
   * Das contas que o app guarda, quais foram excluídas aqui. Conta desativada ou
   * sem acesso ao app continua existindo, e não entra na resposta.
   */
  @Public()
  @UseGuards(ClientGuard)
  @Post('missing')
  @HttpCode(200)
  async missing(
    @Body({ schema: missingAccountsSchema }) { subs }: MissingAccountsDto,
  ): Promise<{ missing: string[] }> {
    return { missing: await this.users.findMissing(subs) };
  }
}
