import { Controller, Get, Param, Req, Res } from '@nestjs/common';
import {
  Authenticate,
  CurrentSession,
  CurrentUser,
  type SessionRecord,
} from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { Request, Response } from 'express';
import { errors } from 'oidc-provider';
import { SystemsService } from '../systems/systems.service.js';
import { User } from '../users/user.entity.js';
import {
  INTERACTION_PATH,
  OidcProviderService,
} from './oidc-provider.service.js';

/** Passagem do login único entre o provedor e as telas da Central. */
@Controller('oidc')
export class OidcController {
  constructor(
    private readonly oidc: OidcProviderService,
    private readonly systems: SystemsService,
  ) {}

  /**
   * Uma aplicação pediu login. Já entrou na Central e tem o sistema liberado:
   * segue direto, sem tela. Senão, vai para o login ou para o aviso de falta
   * de acesso, e as duas telas voltam para cá.
   */
  @Authenticate({ optional: true })
  @Can.Anyone()
  @Get('interaction/:uid')
  async interaction(
    @Param('uid') uid: string,
    @CurrentUser() user: User | null,
    @CurrentSession() session: SessionRecord | null,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    response.setHeader('Cache-Control', 'no-store');
    const pending = await this.pending(request, response);
    // Login vencido ou de outra aba: o portal é um bom lugar para recomeçar.
    if (!pending || pending.uid !== uid) return response.redirect(303, '/');

    const back = encodeURIComponent(`${INTERACTION_PATH}/${uid}`);
    if (!user || !session) {
      return response.redirect(303, `/login?continuar=${back}`);
    }
    const clientId = String(pending.params.client_id);
    if (!(await this.systems.isReleasedFor(user, clientId))) {
      return response.redirect(303, `/sem-acesso?continuar=${back}`);
    }

    await this.oidc.provider.interactionFinished(
      request,
      response,
      {
        login: {
          accountId: user.id,
          // Quando a senha foi conferida de verdade, não agora.
          ts: Math.floor(session.createdAt.getTime() / 1000),
        },
      },
      { mergeWithLastSubmission: false },
    );
  }

  private async pending(request: Request, response: Response) {
    try {
      return await this.oidc.provider.interactionDetails(request, response);
    } catch (error) {
      if (error instanceof errors.SessionNotFound) return null;
      throw error;
    }
  }
}
