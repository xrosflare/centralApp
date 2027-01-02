import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SystemsModule } from '../systems/systems.module.js';
import { UsersModule } from '../users/users.module.js';
import { AccountsController } from './accounts.controller.js';
import { CentralSessions } from './central-sessions.service.js';
import { LogoutNotices } from './logout-notices.service.js';
import { OidcController } from './oidc.controller.js';
import { OidcPayload } from './oidc-payload.entity.js';
import { OidcProviderService } from './oidc-provider.service.js';
import { OidcStore } from './oidc.store.js';
import { SigningKey } from './signing-key.entity.js';
import { SigningKeysService } from './signing-keys.service.js';

/** Login único: a Central como provedor OpenID Connect (INTEGRACAO.md). */
@Module({
  imports: [
    TypeOrmModule.forFeature([OidcPayload, SigningKey]),
    SystemsModule,
    UsersModule,
  ],
  controllers: [OidcController, AccountsController],
  providers: [
    CentralSessions,
    LogoutNotices,
    OidcProviderService,
    OidcStore,
    SigningKeysService,
  ],
})
export class OidcModule {}
