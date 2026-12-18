import {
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
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import { DatabaseService } from '../../infra/database.service';
import { RedisService } from '../../infra/redis.service';
import { AuditService } from '../audit/audit.service';
import { PushService } from '../../providers/push/push.service';
import {
  AdminJwtGuard,
  AuthenticatedRequest,
  PermissionsGuard,
  RequirePermissions,
} from '../../common/guards/auth.guards';
import { computeSafetyReadiness, maskEmail, maskPhone } from '../../common/utils/helpers';

class ReasonDto {
  @IsString()
  @MaxLength(300)
  reason!: string;

  @IsOptional()
  @IsString()
  ticketRef?: string;

  @IsOptional()
  @IsBoolean()
  confirmActiveSos?: boolean;

  @IsOptional()
  @IsString()
  suspendedUntil?: string;
}

class RevealPiiDto {
  @IsString()
  @MaxLength(100)
  ticketRef!: string;

  @IsString()
  @MaxLength(300)
  reason!: string;
}

@ApiTags('Admin User Lifecycle')
@ApiBearerAuth()
@UseGuards(AdminJwtGuard, PermissionsGuard)
@Controller('v1/admin/users')
export class AdminUsersController {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
    private readonly audit: AuditService,
    private readonly push: PushService,
  ) {}

  @RequirePermissions('user:read_masked')
  @Get()
  async listUsers(
    @Query('status') status?: string,
    @Query('country') country?: string,
    @Query('search') search?: string,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
  ) {
    const p = Math.max(1, Number(page) || 1);
    const l = Math.min(100, Math.max(1, Number(limit) || 20));
    const offset = (p - 1) * l;

    const { rows } = await this.db.query(
      `SELECT u.id, u.name, u.email, u.phone, u.account_status, u.country_code, u.timezone,
              u.language, u.senior_mode, u.sharing_status, u.created_at,
              (SELECT count(*)::int FROM family_members fm WHERE fm.user_id = u.id AND fm.membership_status = 'active') AS active_families
       FROM users u
       WHERE ($1::text IS NULL OR u.account_status = $1)
         AND ($2::text IS NULL OR u.country_code = $2)
         AND ($3::text IS NULL OR u.name ILIKE '%' || $3 || '%' OR u.id::text = $3)
       ORDER BY u.created_at DESC
       LIMIT $4 OFFSET $5`,
      [status || null, country || null, search || null, l, offset],
    );

    const countRes = await this.db.query<{ total: string }>(
      `SELECT count(*)::text AS total FROM users u
       WHERE ($1::text IS NULL OR u.account_status = $1)
         AND ($2::text IS NULL OR u.country_code = $2)
         AND ($3::text IS NULL OR u.name ILIKE '%' || $3 || '%' OR u.id::text = $3)`,
      [status || null, country || null, search || null],
    );

    return {
      data: rows.map((u) => ({
        id: u.id,
        name: u.name,
        emailMasked: maskEmail(u.email),
        phoneMasked: maskPhone(u.phone),
        accountStatus: u.account_status,
        countryCode: u.country_code,
        timezone: u.timezone,
        language: u.language,
        seniorMode: u.senior_mode,
        sharingStatus: u.sharing_status,
        activeFamilies: u.active_families,
        createdAt: u.created_at,
      })),
      meta: { page: p, limit: l, total: Number(countRes.rows[0].total) },
    };
  }

  @RequirePermissions('user:read_masked')
  @Get(':id')
  async getUser(@Param('id') id: string) {
    const uRes = await this.db.query(
      `SELECT id, name, email, phone, account_status, country_code, timezone, language,
              senior_mode, sharing_status, paused_until, pause_reason, battery_pct,
              deactivated_at, deactivation_reason, suspended_until, created_at
       FROM users WHERE id = $1`,
      [id],
    );
    const u = uRes.rows[0];
    if (!u) throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found.' });

    const [familiesRes, devRes] = await Promise.all([
      this.db.query(
        `SELECT f.id, f.name, f.plan_tier, fm.role, fm.membership_status, fm.joined_at
         FROM family_members fm JOIN families f ON f.id = fm.family_id
         WHERE fm.user_id = $1 ORDER BY fm.created_at DESC`,
        [id],
      ),
      this.db.query(
        `SELECT id, platform, os_version, app_version, manufacturer,
                battery_opt_exempt, location_perm_status, push_perm_status, exact_alarm_perm_status, last_active_at
         FROM user_devices WHERE user_id = $1 AND revoked_at IS NULL ORDER BY last_active_at DESC`,
        [id],
      ),
    ]);

    const latest = devRes.rows[0] ?? null;
    // Notice: ZERO GPS coordinates returned to Admin Support!
    return {
      id: u.id,
      name: u.name,
      emailMasked: maskEmail(u.email),
      phoneMasked: maskPhone(u.phone),
      accountStatus: u.account_status,
      countryCode: u.country_code,
      timezone: u.timezone,
      language: u.language,
      seniorMode: u.senior_mode,
      sharingStatus: u.sharing_status,
      batteryPct: u.battery_pct,
      deactivatedAt: u.deactivated_at,
      deactivationReason: u.deactivation_reason,
      suspendedUntil: u.suspended_until,
      createdAt: u.created_at,
      families: familiesRes.rows,
      devices: devRes.rows,
      safetyReadiness: computeSafetyReadiness(
        latest
          ? {
              platform: latest.platform,
              locationPermStatus: latest.location_perm_status,
              pushPermStatus: latest.push_perm_status,
              batteryOptExempt: latest.battery_opt_exempt,
              exactAlarmPermStatus: latest.exact_alarm_perm_status,
              lastActiveAt: latest.last_active_at,
            }
          : null,
      ),
    };
  }

  @RequirePermissions('user:reveal_pii')
  @Post(':id/reveal-pii')
  async revealPii(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: RevealPiiDto) {
    const { rows } = await this.db.query<{ email: string | null; phone: string | null }>(
      `SELECT email, phone FROM users WHERE id = $1`,
      [id],
    );
    if (!rows[0]) throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found.' });

    await this.audit.log({
      actorAdminId: req.admin!.sub,
      actorRoleKeys: req.admin!.roles,
      action: 'user.reveal_pii',
      targetType: 'user',
      targetId: id,
      ticketRef: dto.ticketRef,
      reason: dto.reason,
      ipAddress: req.ip ?? null,
    });
    return { id, email: rows[0].email, phone: rows[0].phone };
  }

  @RequirePermissions('user:activate')
  @Post(':id/activate')
  async activate(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: ReasonDto) {
    const prev = await this.db.query<{ account_status: string }>(
      `SELECT account_status FROM users WHERE id = $1`,
      [id],
    );
    if (!prev.rows[0]) throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found.' });
    if (prev.rows[0].account_status === 'deleted') {
      throw new ConflictException({ code: 'CANNOT_REACTIVATE_PURGED', message: 'Hard-purged users cannot be reactivated.' });
    }

    await this.db.query(
      `UPDATE users
       SET account_status = 'active', deactivated_at = NULL, deactivation_reason = NULL,
           suspended_until = NULL, deletion_scheduled_at = NULL, updated_at = now()
       WHERE id = $1`,
      [id],
    );
    await this.audit.log({
      actorAdminId: req.admin!.sub,
      actorRoleKeys: req.admin!.roles,
      action: 'user.activate',
      targetType: 'user',
      targetId: id,
      reason: dto.reason,
      beforeJson: { account_status: prev.rows[0].account_status },
      afterJson: { account_status: 'active' },
      ipAddress: req.ip ?? null,
    });
    return { id, accountStatus: 'active' };
  }

  @RequirePermissions('user:deactivate')
  @Post(':id/deactivate')
  async deactivate(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: ReasonDto) {
    return this.changeLockedStatus(req, id, 'deactivated', dto);
  }

  @RequirePermissions('user:suspend')
  @Post(':id/suspend')
  async suspend(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: ReasonDto) {
    return this.changeLockedStatus(req, id, 'suspended', dto);
  }

  @RequirePermissions('user:remove_soft')
  @Delete(':id')
  async softRemove(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: ReasonDto) {
    await this.checkSosAndOwnerGuardrails(id, Boolean(dto.confirmActiveSos));

    const prev = await this.db.query<{ account_status: string }>(
      `SELECT account_status FROM users WHERE id = $1`,
      [id],
    );
    if (!prev.rows[0]) throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found.' });

    await this.db.withTransaction(async (client) => {
      await client.query(
        `UPDATE users
         SET account_status = 'pending_deletion', sharing_status = 'offline',
             deactivation_reason = $2, deletion_scheduled_at = now() + interval '30 days', updated_at = now()
         WHERE id = $1`,
        [id, dto.reason],
      );
      await client.query(
        `UPDATE family_members SET membership_status = 'removed', removed_at = now(), removal_reason = $2
         WHERE user_id = $1 AND membership_status IN ('active', 'pending_approval')`,
        [id, dto.reason],
      );
      await client.query(`UPDATE user_devices SET revoked_at = now() WHERE user_id = $1`, [id]);
      await this.audit.log(
        {
          actorAdminId: req.admin!.sub,
          actorRoleKeys: req.admin!.roles,
          action: 'user.remove_soft',
          targetType: 'user',
          targetId: id,
          reason: dto.reason,
          beforeJson: { account_status: prev.rows[0].account_status },
          afterJson: { account_status: 'pending_deletion' },
          ipAddress: req.ip ?? null,
        },
        client,
      );
    });

    await this.redis.revokeConsumerSessions(id);
    return { id, accountStatus: 'pending_deletion', recoveryWindowDays: 30 };
  }

  /** Irreversible GDPR/DPDP Hard Purge — ALWAYS queued for Maker-Checker 2-person approval */
  @RequirePermissions('user:purge_hard')
  @HttpCode(202)
  @Post(':id/purge')
  async requestHardPurge(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: ReasonDto) {
    const { rows } = await this.db.query<{ id: string }>(
      `INSERT INTO admin_approval_requests (requested_by, action_type, target_type, target_id, payload_json, reason)
       VALUES ($1, 'hard_purge', 'user', $2, $3::jsonb, $4)
       RETURNING id`,
      [req.admin!.sub, id, JSON.stringify({ userId: id }), dto.reason],
    );
    await this.audit.log({
      actorAdminId: req.admin!.sub,
      actorRoleKeys: req.admin!.roles,
      action: 'user.purge_requested',
      targetType: 'user',
      targetId: id,
      reason: dto.reason,
      afterJson: { approvalRequestId: rows[0].id },
      ipAddress: req.ip ?? null,
    });
    return {
      code: 'APPROVAL_REQUIRED',
      approvalRequestId: rows[0].id,
      message: 'Hard purge queued for second approver (super_admin / compliance_dpo).',
    };
  }

  private async changeLockedStatus(
    req: AuthenticatedRequest,
    id: string,
    nextStatus: 'deactivated' | 'suspended',
    dto: ReasonDto,
  ) {
    await this.checkSosAndOwnerGuardrails(id, Boolean(dto.confirmActiveSos));

    const prev = await this.db.query<{ account_status: string }>(
      `SELECT account_status FROM users WHERE id = $1`,
      [id],
    );
    if (!prev.rows[0]) throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found.' });

    const tokens = await this.db.query<{ push_token: string }>(
      `SELECT push_token FROM user_devices WHERE user_id = $1 AND revoked_at IS NULL AND push_token IS NOT NULL`,
      [id],
    );

    await this.db.withTransaction(async (client) => {
      await client.query(
        `UPDATE users
         SET account_status = $2,
             sharing_status = 'offline',
             deactivated_at = now(),
             deactivation_reason = $3,
             suspended_until = $4,
             updated_at = now()
         WHERE id = $1`,
        [id, nextStatus, dto.reason, dto.suspendedUntil ?? null],
      );
      await client.query(`UPDATE user_devices SET revoked_at = now() WHERE user_id = $1`, [id]);
      await this.audit.log(
        {
          actorAdminId: req.admin!.sub,
          actorRoleKeys: req.admin!.roles,
          action: `user.${nextStatus === 'deactivated' ? 'deactivate' : 'suspend'}`,
          targetType: 'user',
          targetId: id,
          ticketRef: dto.ticketRef ?? null,
          reason: dto.reason,
          beforeJson: { account_status: prev.rows[0].account_status },
          afterJson: { account_status: nextStatus },
          ipAddress: req.ip ?? null,
        },
        client,
      );
    });

    await this.redis.revokeConsumerSessions(id);
    await this.push.sendDataPush({
      tokens: tokens.rows.map((r) => r.push_token),
      type: 'FORCE_LOGOUT_WIPE',
      priority: 'high',
      data: { reason: nextStatus },
    });

    return { id, accountStatus: nextStatus };
  }

  private async checkSosAndOwnerGuardrails(userId: string, confirmActiveSos: boolean) {
    const sosRes = await this.db.query<{ cnt: string }>(
      `SELECT count(*)::text AS cnt FROM sos_incidents WHERE triggered_by = $1 AND status = 'active'`,
      [userId],
    );
    if (Number(sosRes.rows[0].cnt) > 0 && !confirmActiveSos) {
      throw new ConflictException({
        code: 'ACTIVE_SOS_WARNING',
        message: 'User has an active SOS incident! Pass confirmActiveSos=true only after emergency review.',
      });
    }

    const ownerRes = await this.db.query<{ family_id: string }>(
      `SELECT fm.family_id FROM family_members fm
       WHERE fm.user_id = $1 AND fm.role = 'owner' AND fm.membership_status = 'active'
         AND EXISTS (
           SELECT 1 FROM family_members o
           WHERE o.family_id = fm.family_id AND o.user_id <> $1 AND o.membership_status = 'active'
         )`,
      [userId],
    );
    if (ownerRes.rows.length > 0) {
      throw new ConflictException({
        code: 'OWNER_TRANSFER_REQUIRED',
        message: 'User owns active family circle(s) with other members. Transfer ownership first.',
        details: { familyIds: ownerRes.rows.map((r) => r.family_id) },
      });
    }
  }
}
