import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { DatabaseService } from './infra/database.service';
import { RedisService } from './infra/redis.service';
import { AuditService } from './modules/audit/audit.service';
import { IdempotencyService } from './common/services/idempotency.service';
import { SmsRouterService } from './providers/sms/sms-gateway';
import { PushService } from './providers/push/push.service';
import { EmailService } from './providers/email/email.service';
import { AdminJwtGuard, ConsumerJwtGuard, PermissionsGuard } from './common/guards/auth.guards';

@Global()
@Module({
  imports: [JwtModule.register({})],
  providers: [
    DatabaseService,
    RedisService,
    AuditService,
    IdempotencyService,
    SmsRouterService,
    PushService,
    EmailService,
    ConsumerJwtGuard,
    AdminJwtGuard,
    PermissionsGuard,
  ],
  exports: [
    JwtModule,
    DatabaseService,
    RedisService,
    AuditService,
    IdempotencyService,
    SmsRouterService,
    PushService,
    EmailService,
    ConsumerJwtGuard,
    AdminJwtGuard,
    PermissionsGuard,
  ],
})
export class CoreModule {}
