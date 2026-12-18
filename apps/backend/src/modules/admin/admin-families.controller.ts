import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { env } from '../../config/env';
import { DatabaseService } from '../../infra/database.service';
import { AuditService } from '../audit/audit.service';
import { PushService } from '../../providers/push/push.service';
import {
  AdminJwtGuard,
  AuthenticatedRequest,
  PermissionsGuard,
  RequirePermissions,
} from '../../common/guards/auth.guards';
import { generateInviteCode, maskEmail, maskPhone, TIER_DEFAULT_SEAT_LIMIT } from '../../common/utils/helpers';

class AdminAddMemberDto {
  @IsString()
  userId!: string;

  @IsIn(['adult', 'senior', 'child', 'guest'])
  role!: 'adult' | 'senior' | 'child' | 'guest';

  @IsIn(['pending_consent', 'direct_verified'])
  mode!: 'pending_consent' | 'direct_verified';

  @IsOptional()
  @IsString()
  ticketRef?: string;

  @IsString()
  @MaxLength(300)
  reason!: string;
}

class AdminRemoveMemberDto {
  @IsString()
  @MaxLength(300)
  reason!: string;

  @IsOptional()
  @IsBoolean()
  confirmActiveSos?: boolean;
}

class AdminTransferOwnerDto {
  @IsString()
  newOwnerUserId!: string;

  @IsString()
  @MaxLength(300)
  reason!: string;
}

class CreatePlanGrantDto {
  @IsIn(['plus', 'pro'])
  planTier!: 'plus' | 'pro';

  @IsInt()
  @Min(1)
  @Max(730)
  durationDays!: number;

  @IsIn(['promo', 'support_goodwill', 'pilot', 'partner', 'offline_invoice'])
  grantCategory!: 'promo' | 'support_goodwill' | 'pilot' | 'partner' | 'offline_invoice';

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  seatLimitOverride?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  bonusSmsCredits?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  bonusCallCredits?: number;

  @IsOptional()
  @IsIn(['after_paid_end', 'bonus_only', 'temporary_boost'])
  conflictMode?: 'after_paid_end' | 'bonus_only' | 'temporary_boost';

  @IsString()
  @MaxLength(300)
  reason!: string;
}

class GrantSmsCreditsDto {
  @IsInt()
  @Min(1)
  @Max(500)
  smsCredits!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(50)
  callCredits?: number;

  @IsString()
  @MaxLength(300)
  reason!: string;
}

@ApiTags('Admin Families & Plan Grants')
@ApiBearerAuth()
@UseGuards(AdminJwtGuard, PermissionsGuard)
@Controller('v1/admin')
export class AdminFamiliesController {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
    private readonly push: PushService,
  ) {}

  @RequirePermissions('family:read')
  @Get('families')
  async listFamilies(
    @Query('planTier') planTier?: string,
    @Query('planSource') planSource?: string,
    @Query('region') region?: string,
    @Query('search') search?: string,
  ) {
    const { rows } = await this.db.query(
      `SELECT f.id, f.name, f.region, f.status, f.plan_tier, f.plan_source, f.plan_expires_at,
              f.seat_limit, f.sms_bonus_credits, f.call_bonus_credits, f.created_at,
              (SELECT count(*)::int FROM family_members fm WHERE fm.family_id = f.id AND fm.membership_status = 'active') AS active_members,
              (SELECT COALESCE(sum(units_used),0)::int FROM sms_usage_ledger s
               WHERE s.family_id = f.id AND s.created_at >= date_trunc('month', now())) AS sms_used_this_month
       FROM families f
       WHERE ($1::text IS NULL OR f.plan_tier = $1)
         AND ($2::text IS NULL OR f.plan_source = $2)
         AND ($3::text IS NULL OR f.region = $3)
         AND ($4::text IS NULL OR f.name ILIKE '%' || $4 || '%' OR f.id::text = $4)
       ORDER BY f.created_at DESC LIMIT 100`,
      [planTier || null, planSource || null, region || null, search || null],
    );
    return rows;
  }

  @RequirePermissions('family:read')
  @Get('families/:id')
  async getFamily(@Param('id') id: string) {
    const famRes = await this.db.query(
      `SELECT id, name, region, status, plan_tier, plan_source, plan_expires_at,
              seat_limit, invite_code, invite_expires_at, sms_bonus_credits, call_bonus_credits, created_at
       FROM families WHERE id = $1`,
      [id],
    );
    if (!famRes.rows[0]) throw new NotFoundException({ code: 'FAMILY_NOT_FOUND', message: 'Family not found.' });

    const [membersRes, grantsRes, subRes, smsRes] = await Promise.all([
      this.db.query(
        `SELECT fm.id, fm.user_id, fm.role, fm.membership_status, fm.added_by_type, fm.joined_at,
                u.name, u.email, u.phone, u.account_status, u.sharing_status
         FROM family_members fm JOIN users u ON u.id = fm.user_id
         WHERE fm.family_id = $1 ORDER BY fm.created_at ASC`,
        [id],
      ),
      this.db.query(
        `SELECT id, plan_tier, grant_category, is_complimentary, seat_limit_override,
                bonus_sms_credits, bonus_call_credits, starts_at, expires_at, status, reason
         FROM plan_grants WHERE family_id = $1 ORDER BY created_at DESC LIMIT 20`,
        [id],
      ),
      this.db.query(
        `SELECT id, provider, plan_tier, billing_cycle, status, is_complimentary, current_period_end
         FROM subscriptions WHERE family_id = $1 ORDER BY created_at DESC LIMIT 5`,
        [id],
      ),
      this.db.query(
        `SELECT COALESCE(sum(units_used),0)::int AS units, COALESCE(sum(cost_minor_units),0)::bigint AS cost
         FROM sms_usage_ledger WHERE family_id = $1 AND created_at >= date_trunc('month', now())`,
        [id],
      ),
    ]);

    return {
      family: famRes.rows[0],
      members: membersRes.rows.map((m) => ({
        membershipId: m.id,
        userId: m.user_id,
        name: m.name,
        emailMasked: maskEmail(m.email),
        phoneMasked: maskPhone(m.phone),
        role: m.role,
        membershipStatus: m.membership_status,
        accountStatus: m.account_status,
        sharingStatus: m.sharing_status,
        addedByType: m.added_by_type,
        joinedAt: m.joined_at,
      })),
      planGrants: grantsRes.rows,
      subscriptions: subRes.rows,
      smsThisMonth: smsRes.rows[0],
    };
  }

  @RequirePermissions('family:add_member')
  @Post('families/:id/members')
  async addMember(
    @Req() req: AuthenticatedRequest,
    @Param('id') familyId: string,
    @Body() dto: AdminAddMemberDto,
  ) {
    if (dto.mode === 'direct_verified' && !dto.ticketRef) {
      throw new BadRequestException({
        code: 'TICKET_REF_REQUIRED',
        message: 'Verified consent ticketRef is required for direct_verified add.',
      });
    }

    const famRes = await this.db.query<{ seat_limit: number; status: string }>(
      `SELECT seat_limit, status FROM families WHERE id = $1`,
      [familyId],
    );
    if (!famRes.rows[0] || famRes.rows[0].status !== 'active') {
      throw new BadRequestException({ code: 'INVALID_FAMILY', message: 'Family not found or inactive.' });
    }

    const countRes = await this.db.query<{ cnt: string }>(
      `SELECT count(*)::text AS cnt FROM family_members WHERE family_id = $1 AND membership_status = 'active'`,
      [familyId],
    );
    if (Number(countRes.rows[0].cnt) >= famRes.rows[0].seat_limit) {
      throw new ConflictException({
        code: 'SEAT_LIMIT_REACHED',
        message: `Family reached seat limit (${famRes.rows[0].seat_limit}). Override seat limit or upgrade plan first.`,
      });
    }

    const status = dto.mode === 'direct_verified' ? 'active' : 'pending_approval';
    const member = await this.db.withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO family_members
         (family_id, user_id, role, membership_status, added_by_type, added_by_id, consent_ticket_ref, guest_expires_at, joined_at)
         VALUES ($1, $2, $3, $4, 'admin', $5, $6,
           CASE WHEN $3 = 'guest' THEN now() + interval '24 hours' ELSE NULL END,
           CASE WHEN $4 = 'active' THEN now() ELSE NULL END)
         RETURNING id, family_id, user_id, role, membership_status`,
        [familyId, dto.userId, dto.role, status, req.admin!.sub, dto.ticketRef ?? null],
      );
      await this.audit.log(
        {
          actorAdminId: req.admin!.sub,
          actorRoleKeys: req.admin!.roles,
          action: 'family.add_member',
          targetType: 'family',
          targetId: familyId,
          ticketRef: dto.ticketRef ?? null,
          reason: dto.reason,
          afterJson: rows[0],
          ipAddress: req.ip ?? null,
        },
        client,
      );
      return rows[0];
    });
    return member;
  }

  @RequirePermissions('family:remove_member')
  @Delete('families/:id/members/:userId')
  async removeMember(
    @Req() req: AuthenticatedRequest,
    @Param('id') familyId: string,
    @Param('userId') userId: string,
    @Body() dto: AdminRemoveMemberDto,
  ) {
    const memberRes = await this.db.query<{ role: string }>(
      `SELECT role FROM family_members WHERE family_id = $1 AND user_id = $2 AND membership_status IN ('active', 'pending_approval')`,
      [familyId, userId],
    );
    if (!memberRes.rows[0]) {
      throw new NotFoundException({ code: 'MEMBER_NOT_FOUND', message: 'Active membership not found.' });
    }
    if (memberRes.rows[0].role === 'owner') {
      throw new ConflictException({
        code: 'OWNER_TRANSFER_REQUIRED',
        message: 'Transfer family ownership before removing the owner.',
      });
    }

    const sosRes = await this.db.query<{ cnt: string }>(
      `SELECT count(*)::text AS cnt FROM sos_incidents WHERE family_id = $1 AND triggered_by = $2 AND status = 'active'`,
      [familyId, userId],
    );
    if (Number(sosRes.rows[0].cnt) > 0 && !dto.confirmActiveSos) {
      throw new ConflictException({
        code: 'ACTIVE_SOS_WARNING',
        message: 'Member has an active SOS in this circle. Pass confirmActiveSos=true to proceed.',
      });
    }

    await this.db.withTransaction(async (client) => {
      await client.query(
        `UPDATE family_members SET membership_status = 'removed', removed_at = now(), removal_reason = $3
         WHERE family_id = $1 AND user_id = $2 AND membership_status IN ('active', 'pending_approval')`,
        [familyId, userId, dto.reason],
      );
      await this.audit.log(
        {
          actorAdminId: req.admin!.sub,
          actorRoleKeys: req.admin!.roles,
          action: 'family.remove_member',
          targetType: 'family',
          targetId: familyId,
          reason: dto.reason,
          beforeJson: { userId, role: memberRes.rows[0].role },
          afterJson: { userId, membershipStatus: 'removed' },
          ipAddress: req.ip ?? null,
        },
        client,
      );
    });

    await this.push.sendDataPush({
      tokens: [],
      type: 'FORCE_LOGOUT_WIPE',
      priority: 'high',
      data: { reason: 'removed', family_id: familyId },
    });
    return { familyId, userId, removed: true };
  }

  @RequirePermissions('family:transfer_owner')
  @Post('families/:id/transfer-owner')
  async transferOwner(
    @Req() req: AuthenticatedRequest,
    @Param('id') familyId: string,
    @Body() dto: AdminTransferOwnerDto,
  ) {
    return this.db.withTransaction(async (client) => {
      const target = await client.query(
        `SELECT 1 FROM family_members WHERE family_id = $1 AND user_id = $2 AND membership_status = 'active'`,
        [familyId, dto.newOwnerUserId],
      );
      if (!target.rows[0]) {
        throw new BadRequestException({ code: 'TARGET_NOT_MEMBER', message: 'New owner must be an active member.' });
      }
      await client.query(`UPDATE family_members SET role = 'adult' WHERE family_id = $1 AND role = 'owner'`, [familyId]);
      await client.query(`UPDATE family_members SET role = 'owner' WHERE family_id = $1 AND user_id = $2`, [familyId, dto.newOwnerUserId]);
      await this.audit.log(
        {
          actorAdminId: req.admin!.sub,
          actorRoleKeys: req.admin!.roles,
          action: 'family.transfer_owner',
          targetType: 'family',
          targetId: familyId,
          reason: dto.reason,
          afterJson: { newOwnerUserId: dto.newOwnerUserId },
          ipAddress: req.ip ?? null,
        },
        client,
      );
      return { familyId, newOwnerUserId: dto.newOwnerUserId };
    });
  }

  @RequirePermissions('family:add_member')
  @Post('families/:id/rotate-invite')
  async rotateInvite(@Req() req: AuthenticatedRequest, @Param('id') familyId: string) {
    const code = generateInviteCode(8);
    const { rows } = await this.db.query(
      `UPDATE families SET invite_code = $2, invite_expires_at = now() + interval '24 hours', updated_at = now()
       WHERE id = $1 RETURNING id, invite_code, invite_expires_at`,
      [familyId, code],
    );
    await this.audit.log({
      actorAdminId: req.admin!.sub,
      actorRoleKeys: req.admin!.roles,
      action: 'family.rotate_invite',
      targetType: 'family',
      targetId: familyId,
      ipAddress: req.ip ?? null,
    });
    return rows[0];
  }

  /** Manual Plan Provisioning — NEVER inflates paid MRR unless offline_invoice */
  @RequirePermissions('plan:grant_manual')
  @HttpCode(201)
  @Post('families/:id/plan-grants')
  async grantPlan(
    @Req() req: AuthenticatedRequest,
    @Param('id') familyId: string,
    @Body() dto: CreatePlanGrantDto,
  ) {
    // Check conflict with active paid store subscription
    const paidSub = await this.db.query<{ id: string; provider: string; current_period_end: string }>(
      `SELECT id, provider, current_period_end FROM subscriptions
       WHERE family_id = $1 AND status = 'active' AND is_complimentary = false LIMIT 1`,
      [familyId],
    );
    if (paidSub.rows[0] && !dto.conflictMode) {
      throw new ConflictException({
        code: 'CONFLICT_PAID_SUB',
        message: 'Family already has an active paid store subscription. Choose conflictMode (after_paid_end | bonus_only | temporary_boost).',
        details: paidSub.rows[0],
      });
    }

    const isSuper = req.admin!.roles.includes('super_admin');
    const needsApproval =
      !isSuper &&
      ((dto.planTier === 'pro' && dto.durationDays > env.thresholds.planGrantApprovalDays) ||
        (dto.bonusSmsCredits ?? 0) > env.thresholds.smsCreditApprovalCap);

    if (needsApproval) {
      const { rows } = await this.db.query<{ id: string }>(
        `INSERT INTO admin_approval_requests (requested_by, action_type, target_type, target_id, payload_json, reason)
         VALUES ($1, 'plan_grant_long', 'family', $2, $3::jsonb, $4) RETURNING id`,
        [req.admin!.sub, familyId, JSON.stringify(dto), dto.reason],
      );
      return {
        code: 'APPROVAL_REQUIRED',
        approvalRequestId: rows[0].id,
        message: `Manual grant exceeds cap (${env.thresholds.planGrantApprovalDays}d Pro / ${env.thresholds.smsCreditApprovalCap} SMS) and was queued for super_admin approval.`,
      };
    }

    const isComplimentary = dto.grantCategory !== 'offline_invoice';
    const seatLimit = dto.seatLimitOverride ?? TIER_DEFAULT_SEAT_LIMIT[dto.planTier];
    const startsAt =
      dto.conflictMode === 'after_paid_end' && paidSub.rows[0]
        ? new Date(paidSub.rows[0].current_period_end)
        : new Date();
    const expiresAt = new Date(startsAt.getTime() + dto.durationDays * 86_400_000);
    const grantStatus = dto.conflictMode === 'after_paid_end' ? 'scheduled' : 'active';

    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO plan_grants
         (family_id, granted_by, plan_tier, grant_category, is_complimentary, seat_limit_override,
          bonus_sms_credits, bonus_call_credits, conflict_mode, starts_at, expires_at, reason, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         RETURNING *`,
        [
          familyId,
          req.admin!.sub,
          dto.planTier,
          dto.grantCategory,
          isComplimentary,
          dto.seatLimitOverride ?? null,
          dto.bonusSmsCredits ?? 0,
          dto.bonusCallCredits ?? 0,
          dto.conflictMode ?? null,
          startsAt,
          expiresAt,
          dto.reason,
          grantStatus,
        ],
      );

      if (grantStatus === 'active' && dto.conflictMode !== 'bonus_only') {
        await client.query(
          `UPDATE families
           SET plan_tier = $2,
               plan_source = 'admin_grant',
               plan_expires_at = $3,
               seat_limit = $4,
               sms_bonus_credits = sms_bonus_credits + $5,
               call_bonus_credits = call_bonus_credits + $6,
               updated_at = now()
           WHERE id = $1`,
          [familyId, dto.planTier, expiresAt, seatLimit, dto.bonusSmsCredits ?? 0, dto.bonusCallCredits ?? 0],
        );
      } else if (dto.bonusSmsCredits || dto.bonusCallCredits) {
        await client.query(
          `UPDATE families
           SET sms_bonus_credits = sms_bonus_credits + $2,
               call_bonus_credits = call_bonus_credits + $3,
               updated_at = now()
           WHERE id = $1`,
          [familyId, dto.bonusSmsCredits ?? 0, dto.bonusCallCredits ?? 0],
        );
      }

      await this.audit.log(
        {
          actorAdminId: req.admin!.sub,
          actorRoleKeys: req.admin!.roles,
          action: 'plan.grant_manual',
          targetType: 'family',
          targetId: familyId,
          reason: dto.reason,
          afterJson: rows[0],
          ipAddress: req.ip ?? null,
        },
        client,
      );
      return rows[0];
    });
  }

  @RequirePermissions('plan:grant_sms_credits')
  @Post('families/:id/sms-credits')
  async grantSmsCredits(
    @Req() req: AuthenticatedRequest,
    @Param('id') familyId: string,
    @Body() dto: GrantSmsCreditsDto,
  ) {
    const { rows } = await this.db.query(
      `UPDATE families
       SET sms_bonus_credits = sms_bonus_credits + $2,
           call_bonus_credits = call_bonus_credits + $3,
           updated_at = now()
       WHERE id = $1
       RETURNING id, sms_bonus_credits, call_bonus_credits`,
      [familyId, dto.smsCredits, dto.callCredits ?? 0],
    );
    await this.audit.log({
      actorAdminId: req.admin!.sub,
      actorRoleKeys: req.admin!.roles,
      action: 'plan.grant_sms_credits',
      targetType: 'family',
      targetId: familyId,
      reason: dto.reason,
      afterJson: dto,
      ipAddress: req.ip ?? null,
    });
    return rows[0];
  }

  @RequirePermissions('family:read')
  @Get('plan-grants')
  async listPlanGrants(@Query('status') status?: string) {
    const { rows } = await this.db.query(
      `SELECT pg.*, f.name AS family_name, a.full_name AS granted_by_name
       FROM plan_grants pg
       JOIN families f ON f.id = pg.family_id
       JOIN admin_users a ON a.id = pg.granted_by
       WHERE ($1::text IS NULL OR pg.status = $1)
       ORDER BY pg.created_at DESC LIMIT 100`,
      [status || null],
    );
    return rows;
  }

  @RequirePermissions('plan:revoke_manual')
  @Post('plan-grants/:grantId/revoke')
  async revokeGrant(
    @Req() req: AuthenticatedRequest,
    @Param('grantId') grantId: string,
    @Body() dto: { reason: string },
  ) {
    return this.db.withTransaction(async (client) => {
      const { rows } = await client.query<{ family_id: string; status: string }>(
        `UPDATE plan_grants
         SET status = 'revoked', revoked_at = now(), revoked_by = $2
         WHERE id = $1 AND status IN ('active', 'scheduled')
         RETURNING family_id, status`,
        [grantId, req.admin!.sub],
      );
      if (!rows[0]) throw new NotFoundException({ code: 'GRANT_NOT_FOUND', message: 'Active grant not found.' });

      // Revert family to active paid store sub if any, else free
      const paidRes = await client.query<{ plan_tier: 'plus' | 'pro'; provider: string; current_period_end: string }>(
        `SELECT plan_tier, provider, current_period_end FROM subscriptions
         WHERE family_id = $1 AND status = 'active' AND is_complimentary = false LIMIT 1`,
        [rows[0].family_id],
      );
      const fallback = paidRes.rows[0];
      await client.query(
        `UPDATE families
         SET plan_tier = $2, plan_source = $3, plan_expires_at = $4, seat_limit = $5, updated_at = now()
         WHERE id = $1`,
        [
          rows[0].family_id,
          fallback?.plan_tier ?? 'free',
          fallback?.provider ?? 'free',
          fallback?.current_period_end ?? null,
          TIER_DEFAULT_SEAT_LIMIT[fallback?.plan_tier ?? 'free'],
        ],
      );

      await this.audit.log(
        {
          actorAdminId: req.admin!.sub,
          actorRoleKeys: req.admin!.roles,
          action: 'plan.revoke_manual',
          targetType: 'plan_grant',
          targetId: grantId,
          reason: dto.reason,
          afterJson: { revertedTo: fallback?.plan_tier ?? 'free' },
          ipAddress: req.ip ?? null,
        },
        client,
      );
      return { grantId, status: 'revoked', revertedTo: fallback?.plan_tier ?? 'free' };
    });
  }
}
