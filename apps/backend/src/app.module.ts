import { Module } from '@nestjs/common';
import { CoreModule } from './core.module';
import { HealthController } from './modules/health/health.controller';
import { AuthController } from './modules/auth/auth.controller';
import { UsersController } from './modules/users/users.controller';
import { FamiliesController } from './modules/families/families.controller';
import { LocationController } from './modules/location/location.controller';
import { SafetyController } from './modules/safety/safety.controller';
import { BillingController } from './modules/billing/billing.controller';
import { AdminAuthController } from './modules/admin/admin-auth.controller';
import { AdminUsersController } from './modules/admin/admin-users.controller';
import { AdminFamiliesController } from './modules/admin/admin-families.controller';
import { AdminGovernanceController } from './modules/admin/admin-governance.controller';
import { FinanceController } from './modules/finance/finance.controller';
import { JobsController } from './modules/jobs/jobs.controller';
import { MaintenanceSchedulerService } from './modules/jobs/scheduler.service';

@Module({
  imports: [CoreModule],
  controllers: [
    HealthController,
    AuthController,
    UsersController,
    FamiliesController,
    LocationController,
    SafetyController,
    BillingController,
    AdminAuthController,
    AdminUsersController,
    AdminFamiliesController,
    AdminGovernanceController,
    FinanceController,
    JobsController,
  ],
  providers: [MaintenanceSchedulerService],
})
export class AppModule {}
