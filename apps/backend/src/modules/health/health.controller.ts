import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../../infra/database.service';
import { RedisService } from '../../infra/redis.service';
import { PushService } from '../../providers/push/push.service';
import { EmailService } from '../../providers/email/email.service';

@ApiTags('Health')
@Controller('v1/health')
export class HealthController {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
    private readonly push: PushService,
    private readonly email: EmailService,
  ) {}

  @Get()
  async check() {
    const [postgres, redis] = await Promise.all([
      this.db.healthCheck(),
      this.redis.healthCheck(),
    ]);
    return {
      status: postgres && redis ? 'ok' : 'degraded',
      service: 'homepulse-backend',
      dependencies: {
        postgres,
        redis,
        fcm: this.push.getDriverMode(),
        email: this.email.getDriverMode(),
      },
      timestamp: new Date().toISOString(),
    };
  }
}
