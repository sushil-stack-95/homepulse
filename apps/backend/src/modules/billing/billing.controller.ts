import { Controller, Get, Param, Post, Body, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../../infra/database.service';
import { AuthenticatedRequest, ConsumerJwtGuard } from '../../common/guards/auth.guards';

@ApiTags('Consumer Billing')
@Controller('v1/billing')
export class BillingController {
  constructor(private readonly db: DatabaseService) {}

  @ApiBearerAuth()
  @UseGuards(ConsumerJwtGuard)
  @Get('status/:familyId')
  async getStatus(@Req() req: AuthenticatedRequest, @Param('familyId') familyId: string) {
    const { rows } = await this.db.query(
      `SELECT f.id, f.plan_tier, f.plan_source, f.plan_expires_at, f.seat_limit,
              f.sms_bonus_credits, f.call_bonus_credits
       FROM families f
       JOIN family_members fm ON fm.family_id = f.id
       WHERE f.id = $1 AND fm.user_id = $2 AND fm.membership_status = 'active'`,
      [familyId, req.consumer!.sub],
    );
    return rows[0] ?? null;
  }

  @Post('razorpay-webhook')
  async razorpayWebhook(@Body() body: Record<string, unknown>) {
    // Production: verify X-Razorpay-Signature with env.razorpayWebhookSecret before persisting
    return { received: true, event: body.event ?? 'unknown' };
  }
}
