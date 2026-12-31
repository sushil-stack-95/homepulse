import * as crypto from 'crypto';
import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Param,
  Post,
  RawBodyRequest,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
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
  async verifyPlay(@Req() req: AuthenticatedRequest, @Body() dto: VerifyStorePurchaseDto) {
    return this.recordVerifiedSubscription(req.consumer!.sub, 'google_play', dto);
  }

  @ApiBearerAuth()
  @UseGuards(ConsumerJwtGuard)
  @Post('verify-apple')
  async verifyApple(@Req() req: AuthenticatedRequest, @Body() dto: VerifyStorePurchaseDto) {
    return this.recordVerifiedSubscription(req.consumer!.sub, 'apple_iap', dto);
  }

  private async recordVerifiedSubscription(
    userId: string,
    provider: 'google_play' | 'apple_iap',
    dto: VerifyStorePurchaseDto,
  ) {
    // Fail-closed in production until real Google Play Developer API / Apple App Store Server API verification is wired.
    const allowUnverified = process.env.ENABLE_UNVERIFIED_STORE_RECEIPTS === 'true';
    if (env.isProd && !allowUnverified) {
      throw new ServiceUnavailableException({
        code: 'BILLING_VERIFICATION_NOT_CONFIGURED',
        message: 'Store receipt verification is not enabled yet in production.',
      });
    }
    if (env.isProd && dto.purchaseToken.startsWith('dev_')) {
      throw new BadRequestException({ code: 'INVALID_RECEIPT', message: 'Dev receipt tokens are rejected in production.' });
    }

    const memberCheck = await this.db.query(
      `SELECT 1 FROM family_members WHERE family_id = $1 AND user_id = $2 AND membership_status = 'active'`,
      [dto.familyId, userId],
    );
    if (!memberCheck.rows[0]) {
      throw new ForbiddenException({
        code: 'NOT_FAMILY_MEMBER',
        message: 'You must be an active member of this family to update its subscription.',
      });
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
    @Req() req: RawBodyRequest<Request>,
    @Body() body: Record<string, unknown>,
  ) {
    if (env.isProd && !env.razorpayWebhookSecret) {
      throw new ServiceUnavailableException({
        code: 'WEBHOOK_NOT_CONFIGURED',
        message: 'Razorpay webhook secret is not configured in production.',
      });
    }
    if (env.razorpayWebhookSecret) {
      if (!signature) {
        throw new UnauthorizedException({ code: 'MISSING_SIGNATURE', message: 'Missing Razorpay webhook signature.' });
      }
      const rawPayload = req.rawBody ? req.rawBody : Buffer.from(JSON.stringify(body), 'utf8');
      const expected = crypto
        .createHmac('sha256', env.razorpayWebhookSecret)
        .update(rawPayload)
        .digest('hex');
      if (
        expected.length !== signature.length ||
        !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
      ) {
        throw new UnauthorizedException({ code: 'INVALID_SIGNATURE', message: 'Invalid Razorpay webhook signature.' });
      }
    }
    // Persist payment.captured idempotently into financial_transactions
    const event = body.event as string | undefined;
    const payload = body.payload as { payment?: { entity?: Record<string, unknown> } } | undefined;
    const pay = payload?.payment?.entity;
    let persisted = false;
    if (event === 'payment.captured' && pay && typeof pay.id === 'string') {
      const gross = Number(pay.amount ?? 0);
      const notes = (pay.notes ?? {}) as Record<string, string>;
      const tax = Math.round(gross - gross / 1.18);
      const fee = Math.round(gross * 0.02);
      const net = Math.max(0, gross - tax - fee);
      await this.db.query(
        `INSERT INTO financial_transactions
         (family_id, provider, provider_tx_id, tx_type, country_code, currency,
          gross_minor_units, tax_minor_units, tax_type, store_fee_minor_units, net_minor_units,
          fx_rate_to_inr, fx_rate_to_usd, reconciliation_status, status, occurred_at)
         VALUES ($1::uuid, 'razorpay', $2, $3, 'IN', 'INR', $4, $5, 'GST_IN', $6, $7, 1, 0.011765, 'pending_payout', 'succeeded', now())
         ON CONFLICT (provider_tx_id) DO NOTHING`,
        [notes.family_id || null, pay.id, notes.tx_type || 'care_pass', gross, tax, fee, net],
      );
      persisted = true;
    }

    return { received: true, verified: Boolean(env.razorpayWebhookSecret), persisted, event: event ?? 'unknown' };
  }
}
