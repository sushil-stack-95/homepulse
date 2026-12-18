import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../../infra/database.service';
import { RedisService } from '../../infra/redis.service';

@ApiTags('Health')
@Controller('v1/health')
export class HealthController {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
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
      dependencies: { postgres, redis },
      timestamp: new Date().toISOString(),
    };
  }
}
