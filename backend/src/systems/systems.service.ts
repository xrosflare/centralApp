import { randomBytes } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import type { AdapterPayload } from 'oidc-provider';
import type { FindOptionsWhere } from 'typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import { AccessChanges } from '../access/access-changes.js';
import { matchesSha256, randomSecret, sha256 } from '../common/secrets.js';
import type { Env } from '../config/env.js';
import {
  isPgError,
  pgConstraint,
  PG_UNIQUE_VIOLATION,
} from '../database/pg-errors.js';
import type { User } from '../users/user.entity.js';
import { System } from './system.entity.js';
import {
  toAdminSystemResponse,
  toSystemResponse,
  type AdminSystemResponse,
  type IntegrationResult,
  type SystemResponse,
} from './system.response.js';
import type {
  CreateSystemDto,
  IntegrationDto,
  UpdateSystemDto,
} from './systems.schemas.js';

/** `Gestão de Projetos` → `gestao-de-projetos`. */
export function clientIdFrom(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 40)
    .replace(/^-|-$/g, '');
  return slug || 'sistema';
}

/** Sistemas ativos que o usuário pode abrir: o administrador, todos. */
function releasedFor(user: User): FindOptionsWhere<System> {
  return user.role === 'admin'
    ? { isActive: true }
    : { isActive: true, users: { id: user.id } };
}

function notIntegrated(): ConflictException {
  return new ConflictException('Este app não usa o login único');
}

@Injectable()
export class SystemsService {
  constructor(
    @InjectRepository(System) private readonly systems: Repository<System>,
    private readonly access: AccessChanges,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Todos os sistemas, inclusive inativos (visão de administração). */
  async findAll(): Promise<AdminSystemResponse[]> {
    const systems = await this.systems.find({ order: { name: 'ASC' } });
    return systems.map(toAdminSystemResponse);
  }

  /**
   * Sistemas ativos que o usuário pode acessar: o administrador vê todos,
   * os demais apenas os vinculados a ele.
   */
  async findForUser(user: User): Promise<SystemResponse[]> {
    const systems = await this.systems.find({
      where: releasedFor(user),
      order: { name: 'ASC' },
    });
    return systems.map(toSystemResponse);
  }

  /** Quem vê o sistema no portal é quem pode entrar nele: a regra é uma só. */
  isReleasedFor(user: User, clientId: string): Promise<boolean> {
    return this.systems.existsBy({ ...releasedFor(user), clientId });
  }

  async findOne(id: string): Promise<AdminSystemResponse> {
    const system = await this.systems.findOneBy({ id });
    if (!system) throw new NotFoundException('App não encontrado');
    return toAdminSystemResponse(system);
  }

  async create(dto: CreateSystemDto): Promise<AdminSystemResponse> {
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
      return toAdminSystemResponse(system);
    } catch (error) {
      throw this.mapWriteError(error);
    }
  }

  async update(id: string, dto: UpdateSystemDto): Promise<AdminSystemResponse> {
    if (Object.keys(dto).length > 0) {
      // UPDATE ... WHERE id: não recria o registro se ele foi excluído no meio do caminho.
      let affected: number | undefined;
      try {
        ({ affected } = await this.systems.update({ id }, dto));
      } catch (error) {
        throw this.mapWriteError(error);
      }
      if (!affected) throw new NotFoundException('App não encontrado');
      // Desativar o sistema encerra as sessões abertas nele.
      await this.access.changed();
    }
    return this.findOne(id);
  }

  async remove(id: string): Promise<void> {
    await this.closeSessions(await this.findOne(id));
    const { affected } = await this.systems.delete({ id });
    if (!affected) throw new NotFoundException('App não encontrado');
  }

  // ---------------------------------------------------------------------------
  // Login único (INTEGRACAO.md)
  // ---------------------------------------------------------------------------

  /** O sistema integrado no formato de cliente do `oidc-provider`. */
  async findClient(clientId: string): Promise<AdapterPayload | undefined> {
    const system = await this.systems
      .createQueryBuilder('system')
      .addSelect('system.clientSecretHash')
      .where('system.clientId = :clientId', { clientId })
      .getOne();
    if (!system?.clientId || !system.clientSecretHash) return undefined;
    return {
      client_id: system.clientId,
      // O hash: quem compara é o `compareClientSecret` do OidcProviderService.
      client_secret: system.clientSecretHash,
      client_name: system.name,
      redirect_uris: system.redirectUris,
      post_logout_redirect_uris: system.postLogoutRedirectUris,
      backchannel_logout_uri: system.backchannelLogoutUri ?? undefined,
      backchannel_logout_session_required: true,
    };
  }

  /** Se estas são as credenciais de um app integrado e ativo. */
  async isClient(clientId: string, secret: string): Promise<boolean> {
    const client = await this.findClient(clientId);
    return (
      !!client &&
      matchesSha256(secret, client.client_secret as string) &&
      this.systems.existsBy({ clientId, isActive: true })
    );
  }

  /** Liga o login único, ou muda os endereços de quem já o usa. */
  async setIntegration(
    id: string,
    dto: IntegrationDto,
  ): Promise<IntegrationResult> {
    const current = await this.findOne(id);
    if (current.integration) {
      await this.systems.update({ id, clientId: Not(IsNull()) }, dto);
      return { system: await this.findOne(id), credentials: null };
    }

    const base = clientIdFrom(current.name);
    for (let attempt = 0; ; attempt++) {
      // `client_id` repetido (nomes parecidos) ganha um final aleatório.
      const clientId = attempt
        ? `${base}-${randomBytes(3).toString('hex')}`
        : base;
      const clientSecret = randomSecret();
      try {
        const { affected } = await this.systems.update(
          { id, clientId: IsNull() },
          { ...dto, clientId, clientSecretHash: sha256(clientSecret) },
        );
        if (!affected) {
          throw new ConflictException(
            'O login único deste app acabou de ser ligado. Recarregue a página.',
          );
        }
        return this.withCredentials(id, clientId, clientSecret);
      } catch (error) {
        const repeated =
          isPgError(error, PG_UNIQUE_VIOLATION) &&
          pgConstraint(error) === 'uq_systems_client_id';
        if (!repeated || attempt === 4) throw error;
      }
    }
  }

  async renewSecret(id: string): Promise<IntegrationResult> {
    const { integration } = await this.findOne(id);
    if (!integration) throw notIntegrated();
    const clientSecret = randomSecret();
    const { affected } = await this.systems.update(
      { id, clientId: integration.clientId },
      { clientSecretHash: sha256(clientSecret) },
    );
    if (!affected) throw notIntegrated();
    return this.withCredentials(id, integration.clientId, clientSecret);
  }

  async removeIntegration(id: string): Promise<AdminSystemResponse> {
    await this.closeSessions(await this.findOne(id));
    await this.systems.update(
      { id },
      {
        clientId: null,
        clientSecretHash: null,
        redirectUris: [],
        postLogoutRedirectUris: [],
        backchannelLogoutUri: null,
      },
    );
    return this.findOne(id);
  }

  /** Avisa a aplicação enquanto a Central ainda sabe o endereço dela. */
  private async closeSessions(system: AdminSystemResponse): Promise<void> {
    if (!system.integration) return;
    await this.access.changed({ closing: system.integration.clientId });
  }

  private async withCredentials(
    id: string,
    clientId: string,
    clientSecret: string,
  ): Promise<IntegrationResult> {
    return {
      system: await this.findOne(id),
      credentials: {
        issuer: this.config.get('OIDC_ISSUER', { infer: true }),
        clientId,
        clientSecret,
      },
    };
  }

  private mapWriteError(error: unknown): unknown {
    if (isPgError(error, PG_UNIQUE_VIOLATION)) {
      return new ConflictException('Já existe um app com esse nome');
    }
    return error;
  }
}
