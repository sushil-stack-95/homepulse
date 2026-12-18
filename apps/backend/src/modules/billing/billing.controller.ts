import * as crypto from 'crypto';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsString } from 'class-validator';
import { env } from '../../config/env';
import { DatabaseService } from '../../infra/database.service';
import { AuthenticatedRequest, ConsumerJwtGuard } from '../../common/guards/auth.guards';
import { TIER_DEFAULT_SEAT_LIMIT } from '../../common/utils/helpers';

class VerifyStorePurchaseDto {
  @IsString()
  familyId!: string;

  @IsIn(['plus', 'pro'])
  planTier!: 'plus' | 'pro';

  @IsIn(['monthly', 'yearly'])
  billingCycle!: 'monthly' | 'yearly';

  @IsString()
  purchaseToken!: string;
}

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

  @ApiBearerAuth()
  @UseGuards(ConsumerJwtGuard)
  @Post('verify-play')
  async verifyPlay(@Body() dto: VerifyStorePurchaseDto) {
    return this.recordVerifiedSubscription('google_play', dto);
  }

  @ApiBearerAuth()
  @UseGuards(ConsumerJwtGuard)
  @Post('verify-apple')
  async verifyApple(@Body() dto: VerifyStorePurchaseDto) {
    return this.recordVerifiedSubscription('apple_iap', dto);
  }

  private async recordVerifiedSubscription(
    provider: 'google_play' | 'apple_iap',
    dto: VerifyStorePurchaseDto,
  ) {
    if (env.isProd && dto.purchaseToken.startsWith('dev_')) {
      throw new BadRequestException({ code: 'INVALID_RECEIPT', message: 'Dev receipt tokens are rejected in production.' });
    }
    const days = dto.billingCycle === 'yearly' ? 365 : 30;
    const periodEnd = new Date(Date.now() + days * 86_400_000);

    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO subscriptions
         (family_id, provider, provider_sub_id, plan_tier, billing_cycle, status, is_complimentary, current_period_start, current_period_end)
         VALUES ($1, $2, $3, $4, $5, 'active', false, now(), $6)
         ON CONFLICT (provider_sub_id) DO UPDATE SET status = 'active', current_period_end = EXCLUDED.current_period_end
         RETURNING *`,
        [dto.familyId, provider, dto.purchaseToken, dto.planTier, dto.billingCycle, periodEnd],
      );
      await client.query(
        `UPDATE families SET plan_tier = $2, plan_source = $3, plan_expires_at = $4, seat_limit = $5, updated_at = now()
         WHERE id = $1`,
        [dto.familyId, dto.planTier, provider, periodEnd, TIER_DEFAULT_SEAT_LIMIT[dto.planTier]],
      );
      return rows[0];
    });
  }

  @Post('razorpay-webhook')
  async razorpayWebhook(
    @Headers('x-razorpay-signature') signature: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    if (env.razorpayWebhookSecret) {
      if (!signature) {
        throw new UnauthorizedException({ code: 'MISSING_SIGNATURE', message: 'Missing Razorpay webhook signature.' });
      }
      const expected = crypto
        .createHmac('sha256', env.razorpayWebhookSecret)
        .update(JSON.stringify(body))
        .digest('hex');
      if (
        expected.length !== signature.length ||
        !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
      ) {
        throw new UnauthorizedException({ code: 'INVALID_SIGNATURE', message: 'Invalid Razorpay webhook signature.' });
      }
    }
    return { received: true, verified: Boolean(env.razorpayWebhookSecret), event: body.event ?? 'unknown' };
  }
}
