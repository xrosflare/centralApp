import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { AdminPolicy } from './admin.policy.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { SessionAuth } from './session-auth.provider.js';
import { TypeOrmSessionStore } from './session.store.js';

@Module({
  imports: [UsersModule],
  controllers: [AuthController],
  providers: [AuthService, SessionAuth, TypeOrmSessionStore, AdminPolicy],
})
export class AuthModule {}
