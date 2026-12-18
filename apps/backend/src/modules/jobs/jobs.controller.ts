import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AdminJwtGuard, PermissionsGuard, RequirePermissions } from '../../common/guards/auth.guards';
import { MaintenanceSchedulerService } from './scheduler.service';

@ApiTags('Admin Maintenance Jobs')
@ApiBearerAuth()
@UseGuards(AdminJwtGuard, PermissionsGuard)
@Controller('v1/admin/jobs')
export class JobsController {
  constructor(private readonly scheduler: MaintenanceSchedulerService) {}

  @RequirePermissions('audit:read')
  @Get('status')
  getStatus() {
    return this.scheduler.stats;
  }

  @RequirePermissions('flags:manage')
  @Post('run-now')
  runNow() {
    return this.scheduler.runTick();
  }
}
