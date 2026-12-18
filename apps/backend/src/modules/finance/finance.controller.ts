import {
  Body,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Response } from 'express';
import { env } from '../../config/env';
import { DatabaseService } from '../../infra/database.service';
import { AuditService } from '../audit/audit.service';
import {
  AdminJwtGuard,
  AuthenticatedRequest,
  PermissionsGuard,
  RequirePermissions,
} from '../../common/guards/auth.guards';

class CreateRefundDto {
  @IsString()
  transactionId!: string;

  @IsIn(['refund', 'chargeback'])
  kind!: 'refund' | 'chargeback';

  @IsInt()
  @Min(1)
  amountMinorUnits!: number;

  @IsString()
  reason!: string;
}

class ReconcilePayoutDto {
  @IsIn(['google_play', 'apple_iap', 'razorpay', 'offline_bank'])
  provider!: 'google_play' | 'apple_iap' | 'razorpay' | 'offline_bank';

  @IsString()
  periodStart!: string; // YYYY-MM-DD

  @IsString()
  periodEnd!: string; // YYYY-MM-DD

  @IsInt()
  @Min(0)
  expectedNetMinor!: number;

  @IsInt()
  @Min(0)
  settledNetMinor!: number;

  @IsIn(['INR', 'USD', 'EUR', 'GBP'])
  currency!: 'INR' | 'USD' | 'EUR' | 'GBP';

  @IsOptional()
  @IsString()
  bankRef?: string;
}

class CreateCostDto {
  @IsString()
  billingMonth!: string; // YYYY-MM-01

  @IsIn(['cloud_compute', 'db_redis', 'maps', 'otp_sms', 'cloud_sms', 'voice_call', 'monitoring', 'compliance'])
  category!: string;

  @IsString()
  vendor!: string;

  @IsOptional()
  @IsString()
  region?: string;

  @IsInt()
  @Min(0)
  amountMinorUnits!: number;

  @IsIn(['INR', 'USD', 'EUR', 'GBP'])
  currency!: 'INR' | 'USD' | 'EUR' | 'GBP';

  @IsOptional()
  @IsNumber()
  fxRateToInr?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

function toDisplayAmount(amountMinorInr: number, displayCurrency: string): number {
  const inr = amountMinorInr / 100;
  if (displayCurrency === 'USD') return Number((inr / 85).toFixed(2));
  if (displayCurrency === 'EUR') return Number((inr / 92).toFixed(2));
  return Number(inr.toFixed(2));
}

@ApiTags('Admin Finance Dashboard')
@ApiBearerAuth()
@UseGuards(AdminJwtGuard, PermissionsGuard)
@Controller('v1/admin/finance')
export class FinanceController {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  @RequirePermissions('finance:view_dashboard')
  @Get('summary')
  async summary(@Query('currency') currency = 'INR', @Query('region') region?: string) {
    const cur = ['INR', 'USD', 'EUR'].includes(currency) ? currency : 'INR';

    const [txRes, paidFamiliesRes, compFamiliesRes, riskRes, smsRes, costRes] = await Promise.all([
      this.db.query<{ gross_inr: string; tax_inr: string; fee_inr: string; net_inr: string; refund_inr: string }>(
        `SELECT
           COALESCE(sum(gross_minor_units * fx_rate_to_inr) FILTER (WHERE status = 'succeeded' AND tx_type IN ('subscription','renewal','care_pass')), 0)::bigint AS gross_inr,
           COALESCE(sum(tax_minor_units * fx_rate_to_inr) FILTER (WHERE status = 'succeeded'), 0)::bigint AS tax_inr,
           COALESCE(sum(store_fee_minor_units * fx_rate_to_inr) FILTER (WHERE status = 'succeeded'), 0)::bigint AS fee_inr,
           COALESCE(sum(net_minor_units * fx_rate_to_inr) FILTER (WHERE status = 'succeeded' AND tx_type IN ('subscription','renewal','care_pass')), 0)::bigint AS net_inr,
           COALESCE(sum(gross_minor_units * fx_rate_to_inr) FILTER (WHERE tx_type IN ('refund','chargeback')), 0)::bigint AS refund_inr
         FROM financial_transactions
         WHERE occurred_at >= date_trunc('month', now())
           AND ($1::text IS NULL OR country_code = $1)`,
        [region || null],
      ),
      this.db.query<{ cnt: string; plus_cnt: string; pro_cnt: string }>(
        `SELECT
           count(*)::text AS cnt,
           count(*) FILTER (WHERE plan_tier = 'plus')::text AS plus_cnt,
           count(*) FILTER (WHERE plan_tier = 'pro')::text AS pro_cnt
         FROM families
         WHERE plan_tier IN ('plus', 'pro') AND plan_source NOT IN ('admin_grant', 'trial', 'free')`,
      ),
      this.db.query<{ cnt: string }>(
        `SELECT count(*)::text AS cnt FROM families WHERE plan_source IN ('admin_grant', 'trial')`,
      ),
      this.db.query<{ cnt: string }>(
        `SELECT count(*)::text AS cnt FROM subscriptions WHERE status IN ('grace', 'paused') AND is_complimentary = false`,
      ),
      this.db.query<{ cost_inr: string }>(
        `SELECT COALESCE(sum(cost_minor_units * CASE WHEN currency = 'USD' THEN 85 WHEN currency = 'EUR' THEN 92 ELSE 1 END), 0)::bigint AS cost_inr
         FROM sms_usage_ledger WHERE created_at >= date_trunc('month', now())`,
      ),
      this.db.query<{ opex_inr: string }>(
        `SELECT COALESCE(sum(amount_minor_units * fx_rate_to_inr), 0)::bigint AS opex_inr
         FROM infra_cost_entries WHERE billing_month = date_trunc('month', now())::date`,
      ),
    ]);

    const t = txRes.rows[0];
    const grossInr = Number(t.gross_inr);
    const taxInr = Number(t.tax_inr);
    const feeInr = Number(t.fee_inr);
    const netInr = Number(t.net_inr);
    const refundInr = Number(t.refund_inr);
    const smsCostInr = Number(smsRes.rows[0].cost_inr);
    const opexInr = Number(costRes.rows[0].opex_inr);
    const operatingProfitInr = netInr - refundInr - smsCostInr - opexInr;
    const paidCount = Number(paidFamiliesRes.rows[0].cnt);

    return {
      currency: cur,
      period: new Date().toISOString().slice(0, 7),
      grossBookings: toDisplayAmount(grossInr, cur),
      taxesWithheld: toDisplayAmount(taxInr, cur),
      storeFees: toDisplayAmount(feeInr, cur),
      refunds: toDisplayAmount(refundInr, cur),
      netRevenue: toDisplayAmount(netInr, cur),
      mrrPaidOnly: toDisplayAmount(netInr, cur),
      arr: toDisplayAmount(netInr * 12, cur),
      variableSmsCost: toDisplayAmount(smsCostInr, cur),
      fixedOpEx: toDisplayAmount(opexInr, cur),
      operatingProfit: toDisplayAmount(operatingProfitInr, cur),
      marginPct: netInr > 0 ? Number(((operatingProfitInr / netInr) * 100).toFixed(1)) : 0,
      activePaidFamilies: paidCount,
      paidBreakdown: {
        plus: Number(paidFamiliesRes.rows[0].plus_cnt),
        pro: Number(paidFamiliesRes.rows[0].pro_cnt),
      },
      grantedOrTrialFamilies: Number(compFamiliesRes.rows[0].cnt),
      arppu: paidCount > 0 ? toDisplayAmount(netInr / paidCount, cur) : 0,
      atRiskSubscriptions: Number(riskRes.rows[0].cnt),
    };
  }

  @RequirePermissions('finance:view_dashboard')
  @Get('pnl')
  async pnl(@Query('currency') currency = 'INR') {
    const cur = ['INR', 'USD', 'EUR'].includes(currency) ? currency : 'INR';
    const [byRegion, costsByCat, smsByRegion] = await Promise.all([
      this.db.query(
        `SELECT country_code,
                sum(gross_minor_units * fx_rate_to_inr)::bigint AS gross_inr,
                sum(tax_minor_units * fx_rate_to_inr)::bigint AS tax_inr,
                sum(store_fee_minor_units * fx_rate_to_inr)::bigint AS fee_inr,
                sum(net_minor_units * fx_rate_to_inr)::bigint AS net_inr
         FROM financial_transactions
         WHERE occurred_at >= date_trunc('month', now()) AND status = 'succeeded'
         GROUP BY country_code ORDER BY net_inr DESC`,
      ),
      this.db.query(
        `SELECT category, sum(amount_minor_units * fx_rate_to_inr)::bigint AS total_inr
         FROM infra_cost_entries
         WHERE billing_month = date_trunc('month', now())::date
         GROUP BY category ORDER BY total_inr DESC`,
      ),
      this.db.query(
        `SELECT region, provider, sum(units_used)::int AS units,
                sum(cost_minor_units * CASE WHEN currency='USD' THEN 85 WHEN currency='EUR' THEN 92 ELSE 1 END)::bigint AS cost_inr
         FROM sms_usage_ledger
         WHERE created_at >= date_trunc('month', now())
         GROUP BY region, provider`,
      ),
    ]);

    return {
      currency: cur,
      revenueByCountry: byRegion.rows.map((r) => ({
        countryCode: r.country_code,
        gross: toDisplayAmount(Number(r.gross_inr), cur),
        tax: toDisplayAmount(Number(r.tax_inr), cur),
        storeFee: toDisplayAmount(Number(r.fee_inr), cur),
        net: toDisplayAmount(Number(r.net_inr), cur),
      })),
      fixedCostsByCategory: costsByCat.rows.map((c) => ({
        category: c.category,
        amount: toDisplayAmount(Number(c.total_inr), cur),
      })),
      smsCostsByRegion: smsByRegion.rows.map((s) => ({
        region: s.region,
        provider: s.provider,
        units: s.units,
        cost: toDisplayAmount(Number(s.cost_inr), cur),
      })),
    };
  }

  @RequirePermissions('finance:view_dashboard')
  @Get('unit-economics')
  async unitEconomics() {
    const { rows } = await this.db.query(
      `SELECT f.id AS family_id, f.name, f.region, f.plan_tier, f.plan_source,
              COALESCE(sum(s.units_used),0)::int AS sms_units,
              COALESCE(sum(s.cost_minor_units),0)::bigint AS sms_cost_minor
       FROM families f
       LEFT JOIN sms_usage_ledger s
         ON s.family_id = f.id AND s.created_at >= date_trunc('month', now())
       GROUP BY f.id
       HAVING COALESCE(sum(s.units_used),0) > 0
       ORDER BY sms_cost_minor DESC LIMIT 25`,
    );
    return { topSmsConsumers: rows };
  }

  @RequirePermissions('finance:view_transactions')
  @Get('transactions')
  async transactions(
    @Query('provider') provider?: string,
    @Query('status') status?: string,
    @Query('reconciliation') recon?: string,
    @Query('page') page = '1',
    @Query('limit') limit = '25',
  ) {
    const p = Math.max(1, Number(page) || 1);
    const l = Math.min(100, Math.max(1, Number(limit) || 25));
    const offset = (p - 1) * l;

    const { rows } = await this.db.query(
      `SELECT id, family_id, provider, provider_tx_id, tx_type, plan_tier, country_code, currency,
              gross_minor_units, tax_minor_units, tax_type, store_fee_minor_units, net_minor_units,
              fx_rate_to_inr, reconciliation_status, status, occurred_at
       FROM financial_transactions
       WHERE ($1::text IS NULL OR provider = $1)
         AND ($2::text IS NULL OR status = $2)
         AND ($3::text IS NULL OR reconciliation_status = $3)
       ORDER BY occurred_at DESC
       LIMIT $4 OFFSET $5`,
      [provider || null, status || null, recon || null, l, offset],
    );
    return { data: rows, meta: { page: p, limit: l } };
  }

  @RequirePermissions('finance:reconcile_payouts')
  @Get('payouts')
  async payouts() {
    const { rows } = await this.db.query(`SELECT * FROM payout_batches ORDER BY period_end DESC LIMIT 50`);
    return rows;
  }

  @RequirePermissions('finance:reconcile_payouts')
  @Post('payouts/reconcile')
  async reconcilePayout(@Req() req: AuthenticatedRequest, @Body() dto: ReconcilePayoutDto) {
    const variance = dto.settledNetMinor - dto.expectedNetMinor;
    const status = variance === 0 ? 'settled' : 'discrepancy';
    const { rows } = await this.db.query(
      `INSERT INTO payout_batches
       (provider, period_start, period_end, expected_net_minor, settled_net_minor, currency, variance_minor, bank_ref, status, settled_at)
       VALUES ($1, $2::date, $3::date, $4, $5, $6, $7, $8, $9, now())
       RETURNING *`,
      [
        dto.provider,
        dto.periodStart,
        dto.periodEnd,
        dto.expectedNetMinor,
        dto.settledNetMinor,
        dto.currency,
        variance,
        dto.bankRef ?? null,
        status,
      ],
    );
    await this.audit.log({
      actorAdminId: req.admin!.sub,
      actorRoleKeys: req.admin!.roles,
      action: 'finance.payout_reconciled',
      targetType: 'payout_batch',
      targetId: rows[0].id,
      afterJson: rows[0],
      ipAddress: req.ip ?? null,
    });
    return rows[0];
  }

  @RequirePermissions('finance:view_dashboard')
  @Get('waterfall')
  async waterfall(@Query('currency') currency = 'INR') {
    const cur = ['INR', 'USD', 'EUR'].includes(currency) ? currency : 'INR';
    const { rows } = await this.db.query<{
      new_subs_inr: string;
      renewals_inr: string;
      care_pass_inr: string;
      refunds_inr: string;
    }>(
      `SELECT
         COALESCE(sum(net_minor_units * fx_rate_to_inr) FILTER (WHERE tx_type = 'subscription' AND status = 'succeeded'), 0)::bigint AS new_subs_inr,
         COALESCE(sum(net_minor_units * fx_rate_to_inr) FILTER (WHERE tx_type = 'renewal' AND status = 'succeeded'), 0)::bigint AS renewals_inr,
         COALESCE(sum(net_minor_units * fx_rate_to_inr) FILTER (WHERE tx_type = 'care_pass' AND status = 'succeeded'), 0)::bigint AS care_pass_inr,
         COALESCE(sum(gross_minor_units * fx_rate_to_inr) FILTER (WHERE tx_type IN ('refund', 'chargeback')), 0)::bigint AS refunds_inr
       FROM financial_transactions
       WHERE occurred_at >= date_trunc('month', now())`,
    );
    const w = rows[0];
    const newSubs = toDisplayAmount(Number(w.new_subs_inr), cur);
    const renewals = toDisplayAmount(Number(w.renewals_inr), cur);
    const carePass = toDisplayAmount(Number(w.care_pass_inr), cur);
    const refunds = toDisplayAmount(Number(w.refunds_inr), cur);
    return {
      currency: cur,
      newSubscriptions: newSubs,
      renewals,
      carePassAddOns: carePass,
      refundsAndChargebacks: refunds,
      endingNetRevenue: Number((newSubs + renewals + carePass - refunds).toFixed(2)),
    };
  }

  @RequirePermissions('finance:manage_refunds')
  @Get('refunds')
  async listRefunds() {
    const { rows } = await this.db.query(
      `SELECT r.*, ft.provider, ft.provider_tx_id, a.full_name AS requested_by_name
       FROM refunds_disputes r
       JOIN financial_transactions ft ON ft.id = r.transaction_id
       LEFT JOIN admin_users a ON a.id = r.requested_by
       ORDER BY r.created_at DESC LIMIT 100`,
    );
    return rows;
  }

  @RequirePermissions('finance:manage_refunds')
  @HttpCode(201)
  @Post('refunds')
  async createRefund(@Req() req: AuthenticatedRequest, @Body() dto: CreateRefundDto) {
    const txRes = await this.db.query<{ id: string; currency: string; gross_minor_units: string }>(
      `SELECT id, currency, gross_minor_units FROM financial_transactions WHERE id = $1`,
      [dto.transactionId],
    );
    const tx = txRes.rows[0];
    if (!tx) throw new NotFoundException({ code: 'TX_NOT_FOUND', message: 'Transaction not found.' });

    const threshold =
      tx.currency === 'USD'
        ? env.thresholds.refundUsdMinor
        : tx.currency === 'EUR'
          ? env.thresholds.refundEurMinor
          : env.thresholds.refundInrMinor;

    const isSuper = req.admin!.roles.includes('super_admin');
    if (!isSuper && dto.amountMinorUnits > threshold) {
      const { rows } = await this.db.query<{ id: string }>(
        `INSERT INTO admin_approval_requests (requested_by, action_type, target_type, target_id, payload_json, reason)
         VALUES ($1, 'refund_high_value', 'financial_transaction', $2, $3::jsonb, $4) RETURNING id`,
        [req.admin!.sub, dto.transactionId, JSON.stringify(dto), dto.reason],
      );
      return {
        code: 'APPROVAL_REQUIRED',
        approvalRequestId: rows[0].id,
        message: 'Refund exceeds approval threshold and was queued for super_admin sign-off.',
      };
    }

    const { rows } = await this.db.query(
      `INSERT INTO refunds_disputes (transaction_id, kind, amount_minor_units, currency, reason, requested_by, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'processing') RETURNING *`,
      [dto.transactionId, dto.kind, dto.amountMinorUnits, tx.currency, dto.reason, req.admin!.sub],
    );
    await this.audit.log({
      actorAdminId: req.admin!.sub,
      actorRoleKeys: req.admin!.roles,
      action: 'finance.refund_created',
      targetType: 'financial_transaction',
      targetId: dto.transactionId,
      reason: dto.reason,
      afterJson: rows[0],
      ipAddress: req.ip ?? null,
    });
    return rows[0];
  }

  @RequirePermissions('finance:manage_costs')
  @Get('costs')
  async listCosts() {
    const { rows } = await this.db.query(
      `SELECT * FROM infra_cost_entries ORDER BY billing_month DESC, created_at DESC LIMIT 100`,
    );
    return rows;
  }

  @RequirePermissions('finance:manage_costs')
  @Post('costs')
  async createCost(@Req() req: AuthenticatedRequest, @Body() dto: CreateCostDto) {
    const fx = dto.fxRateToInr ?? (dto.currency === 'USD' ? 85 : dto.currency === 'EUR' ? 92 : 1);
    const { rows } = await this.db.query(
      `INSERT INTO infra_cost_entries
       (billing_month, category, vendor, region, amount_minor_units, currency, fx_rate_to_inr, notes, entered_by)
       VALUES ($1::date, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [dto.billingMonth, dto.category, dto.vendor, dto.region ?? null, dto.amountMinorUnits, dto.currency, fx, dto.notes ?? null, req.admin!.sub],
    );
    await this.audit.log({
      actorAdminId: req.admin!.sub,
      actorRoleKeys: req.admin!.roles,
      action: 'finance.cost_added',
      targetType: 'infra_cost',
      targetId: rows[0].id,
      afterJson: rows[0],
      ipAddress: req.ip ?? null,
    });
    return rows[0];
  }

  @RequirePermissions('finance:export_reports')
  @Get('export')
  async exportCsv(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const { rows } = await this.db.query(
      `SELECT id, provider, provider_tx_id, tx_type, country_code, currency,
              gross_minor_units, tax_minor_units, store_fee_minor_units, net_minor_units,
              reconciliation_status, status, occurred_at
       FROM financial_transactions ORDER BY occurred_at DESC LIMIT 1000`,
    );
    await this.audit.log({
      actorAdminId: req.admin!.sub,
      actorRoleKeys: req.admin!.roles,
      action: 'finance.export_csv',
      targetType: 'financial_transactions',
      ipAddress: req.ip ?? null,
    });

    const header = 'id,provider,provider_tx_id,tx_type,country,currency,gross_minor,tax_minor,fee_minor,net_minor,recon,status,occurred_at\n';
    const body = rows
      .map((r) =>
        [
          r.id, r.provider, r.provider_tx_id, r.tx_type, r.country_code, r.currency,
          r.gross_minor_units, r.tax_minor_units, r.store_fee_minor_units, r.net_minor_units,
          r.reconciliation_status, r.status, new Date(r.occurred_at).toISOString(),
        ].join(','),
      )
      .join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="homepulse-transactions.csv"');
    res.send(header + body);
  }
}
