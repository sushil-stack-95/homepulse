import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsIn, IsString, MinLength } from 'class-validator';
import { DatabaseService } from '../../infra/database.service';
import { RedisService } from '../../infra/redis.service';
import { AuditService } from '../audit/audit.service';
import { encryptSecret, hashPassword } from '../../common/utils/crypto';
import { buildOtpAuthUri, generateBase32Secret } from '../../common/utils/totp';
import {
  AdminJwtGuard,
  AuthenticatedRequest,
  PermissionsGuard,
  RequirePermissions,
} from '../../common/guards/auth.guards';

class ApprovalDecisionDto {
  @IsIn(['approved', 'rejected'])
  decision!: 'approved' | 'rejected';

  @IsString()
  reason!: string;
}

class ToggleFlagDto {
  @IsBoolean()
  enabled!: boolean;
}

class CreateAdminUserDto {
  @IsEmail()
  email!: string;

  @IsString()
  fullName!: string;

  @IsString()
  @MinLength(12)
  password!: string;

  @IsIn(['super_admin', 'finance_admin', 'ops_admin', 'support_agent', 'compliance_dpo', 'readonly_analyst'])
  roleKey!: string;
}

class UpdateAdminStatusDto {
  @IsIn(['active', 'disabled'])
  status!: 'active' | 'disabled';
}

@ApiTags('Admin Governance, Approvals, Audit & Flags')
@ApiBearerAuth()
@UseGuards(AdminJwtGuard, PermissionsGuard)
@Controller('v1/admin')
export class AdminGovernanceController {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
    private readonly audit: AuditService,
  ) {}

  @RequirePermissions('sos:read_metadata')
  @Get('sos-metadata')
  async sosMetadata() {
    // Strictly metadata only — ZERO latitude/longitude coordinates returned!
    const { rows } = await this.db.query(
      `SELECT s.id, s.family_id, f.region, s.status, s.push_sent_count,
              s.cloud_sms_sent_count, s.call_alert_count, s.sms_cost_minor_units,
              s.currency, s.created_at, s.resolved_at
       FROM sos_incidents s
       JOIN families f ON f.id = s.family_id
       ORDER BY s.created_at DESC LIMIT 100`,
    );
    return rows;
  }

  @Get('approvals')
  async listApprovals(@Query('status') status = 'pending') {
    const { rows } = await this.db.query(
      `SELECT ar.*, req_u.full_name AS requested_by_name, app_u.full_name AS approved_by_name
       FROM admin_approval_requests ar
       JOIN admin_users req_u ON req_u.id = ar.requested_by
       LEFT JOIN admin_users app_u ON app_u.id = ar.approved_by
       WHERE ($1 = 'all' OR ar.status = $1)
       ORDER BY ar.created_at DESC LIMIT 100`,
      [status],
    );
    return rows;
  }

  @Post('approvals/:id/decision')
  async decideApproval(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: ApprovalDecisionDto,
  ) {
    const arRes = await this.db.query<{
      requested_by: string;
      status: string;
      action_type: string;
      target_id: string;
      payload_json: Record<string, unknown>;
      reason: string;
    }>(
      `SELECT requested_by, status, action_type, target_id, payload_json, reason FROM admin_approval_requests WHERE id = $1`,
      [id],
    );
    const ar = arRes.rows[0];
    if (!ar) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Approval request not found.' });
    if (ar.status !== 'pending') throw new BadRequestException({ code: 'ALREADY_RESOLVED', message: 'Request already resolved.' });
    if (ar.requested_by === req.admin!.sub) {
      throw new BadRequestException({ code: 'MAKER_CHECKER_VIOLATION', message: 'Requester cannot approve their own request.' });
    }

    let executedAction: string | null = null;
    await this.db.withTransaction(async (client) => {
      await client.query(
        `UPDATE admin_approval_requests SET status = $2, approved_by = $3, resolved_at = now() WHERE id = $1`,
        [id, dto.decision, req.admin!.sub],
      );

      // Auto-execute approved maker-checker action atomically!
      if (dto.decision === 'approved') {
        if (ar.action_type === 'hard_purge') {
          await client.query(
            `UPDATE users
             SET name = 'Deleted User', email = NULL, phone = NULL,
                 account_status = 'deleted', sharing_status = 'offline',
                 last_location = NULL, pause_note = NULL, updated_at = now()
             WHERE id = $1`,
            [ar.target_id],
          );
          await client.query(`DELETE FROM location_history WHERE user_id = $1`, [ar.target_id]);
          await client.query(`DELETE FROM user_devices WHERE user_id = $1`, [ar.target_id]);
          executedAction = 'user_hard_purged';
        } else if (ar.action_type === 'refund_high_value') {
          const p = ar.payload_json;
          await client.query(
            `INSERT INTO refunds_disputes (transaction_id, kind, amount_minor_units, currency, reason, requested_by, approved_by, status)
             SELECT $1::uuid, $2, $3::bigint, currency, $4, $5::uuid, $6::uuid, 'processing'
             FROM financial_transactions WHERE id = $1::uuid`,
            [ar.target_id, p.kind ?? 'refund', p.amountMinorUnits ?? 0, ar.reason, ar.requested_by, req.admin!.sub],
          );
          executedAction = 'refund_queued_for_processing';
        } else if (ar.action_type === 'plan_grant_long') {
          const p = ar.payload_json;
          const days = Number(p.durationDays ?? 30);
          const tier = p.planTier === 'plus' ? 'plus' : 'pro';
          const expiresAt = new Date(Date.now() + days * 86_400_000);
          await client.query(
            `INSERT INTO plan_grants (family_id, granted_by, approved_by, plan_tier, grant_category, is_complimentary, bonus_sms_credits, starts_at, expires_at, reason, status)
             VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, true, $6, now(), $7, $8, 'active')`,
            [ar.target_id, ar.requested_by, req.admin!.sub, tier, p.grantCategory ?? 'promo', Number(p.bonusSmsCredits ?? 0), expiresAt, ar.reason],
          );
          await client.query(
            `UPDATE families SET plan_tier = $2, plan_source = 'admin_grant', plan_expires_at = $3, updated_at = now() WHERE id = $1::uuid`,
            [ar.target_id, tier, expiresAt],
          );
          executedAction = 'long_plan_grant_activated';
        }
      }

      await this.audit.log(
        {
          actorAdminId: req.admin!.sub,
          actorRoleKeys: req.admin!.roles,
          action: `approval.${dto.decision}`,
          targetType: ar.action_type,
          targetId: ar.target_id,
          reason: dto.reason,
          afterJson: { executedAction },
          ipAddress: req.ip ?? null,
        },
        client,
      );
    });
    return { id, status: dto.decision, executedAction };
  }

  @RequirePermissions('audit:read')
  @Get('audit-logs')
  async auditLogs(@Query('action') action?: string, @Query('limit') limit = '100') {
    const l = Math.min(250, Math.max(1, Number(limit) || 100));
    const { rows } = await this.db.query(
      `SELECT al.id, a.full_name AS actor_name, a.email AS actor_email, al.actor_role_keys,
              al.action, al.target_type, al.target_id, al.ticket_ref, al.reason, al.ip_address, al.created_at
       FROM admin_audit_logs al
       JOIN admin_users a ON a.id = al.actor_admin_id
       WHERE ($1::text IS NULL OR al.action ILIKE '%' || $1 || '%')
       ORDER BY al.created_at DESC LIMIT $2`,
      [action || null, l],
    );
    return rows;
  }

  @RequirePermissions('rbac:manage_roles')
  @Get('roles')
  async listRoles() {
    const { rows } = await this.db.query(
      `SELECT r.id, r.key, r.name, r.description,
              COALESCE(array_agg(p.key ORDER BY p.key) FILTER (WHERE p.key IS NOT NULL), '{}') AS permissions
       FROM roles r
       LEFT JOIN role_permissions rp ON rp.role_id = r.id
       LEFT JOIN permissions p ON p.id = rp.permission_id
       GROUP BY r.id ORDER BY r.key`,
    );
    return rows;
  }

  @RequirePermissions('rbac:manage_roles')
  @Get('admins')
  async listAdmins() {
    const { rows } = await this.db.query(
      `SELECT a.id, a.email, a.full_name, a.mfa_enabled, a.status, a.last_login_at, a.created_at,
              COALESCE(array_agg(r.key ORDER BY r.key) FILTER (WHERE r.key IS NOT NULL), '{}') AS roles
       FROM admin_users a
       LEFT JOIN admin_user_roles aur ON aur.admin_user_id = a.id
       LEFT JOIN roles r ON r.id = aur.role_id
       GROUP BY a.id ORDER BY a.created_at DESC`,
    );
    return rows;
  }

  @RequirePermissions('rbac:manage_roles')
  @Post('admins')
  async createAdmin(@Req() req: AuthenticatedRequest, @Body() dto: CreateAdminUserDto) {
    const roleRes = await this.db.query<{ id: string }>(`SELECT id FROM roles WHERE key = $1`, [dto.roleKey]);
    if (!roleRes.rows[0]) throw new BadRequestException({ code: 'INVALID_ROLE', message: 'Role not found.' });

    const totpSecret = generateBase32Secret();
    const created = await this.db.withTransaction(async (client) => {
      const { rows } = await client.query<{ id: string; email: string; full_name: string; status: string }>(
        `INSERT INTO admin_users (email, full_name, password_hash, mfa_secret_enc, mfa_enabled, status)
         VALUES ($1, $2, $3, $4, true, 'active')
         RETURNING id, email, full_name, status`,
        [dto.email.toLowerCase(), dto.fullName, hashPassword(dto.password), encryptSecret(totpSecret)],
      );
      await client.query(
        `INSERT INTO admin_user_roles (admin_user_id, role_id, assigned_by) VALUES ($1, $2, $3)`,
        [rows[0].id, roleRes.rows[0].id, req.admin!.sub],
      );
      await this.audit.log(
        {
          actorAdminId: req.admin!.sub,
          actorRoleKeys: req.admin!.roles,
          action: 'rbac.admin_created',
          targetType: 'admin_user',
          targetId: rows[0].id,
          afterJson: { email: rows[0].email, role: dto.roleKey },
          ipAddress: req.ip ?? null,
        },
        client,
      );
      return rows[0];
    });

    return {
      ...created,
      role: dto.roleKey,
      totpSecret,
      otpAuthUri: buildOtpAuthUri(created.email, totpSecret),
    };
  }

  @RequirePermissions('rbac:manage_roles')
  @Patch('admins/:id/status')
  async updateAdminStatus(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateAdminStatusDto,
  ) {
    if (id === req.admin!.sub && dto.status === 'disabled') {
      throw new BadRequestException({ code: 'CANNOT_DISABLE_SELF', message: 'You cannot disable your own admin account.' });
    }
    const { rows } = await this.db.query(
      `UPDATE admin_users SET status = $2, updated_at = now() WHERE id = $1 RETURNING id, email, status`,
      [id, dto.status],
    );
    if (!rows[0]) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Admin user not found.' });
    if (dto.status === 'disabled') await this.redis.revokeAdminSessions(id);
    await this.audit.log({
      actorAdminId: req.admin!.sub,
      actorRoleKeys: req.admin!.roles,
      action: 'rbac.admin_status_updated',
      targetType: 'admin_user',
      targetId: id,
      afterJson: { status: dto.status },
      ipAddress: req.ip ?? null,
    });
    return rows[0];
  }

  @RequirePermissions('flags:manage')
  @Get('feature-flags')
  async listFlags() {
    const { rows } = await this.db.query(`SELECT * FROM feature_flags ORDER BY key`);
    return rows;
  }

  @RequirePermissions('flags:manage')
  @Patch('feature-flags/:key')
  async toggleFlag(
    @Req() req: AuthenticatedRequest,
    @Param('key') key: string,
    @Body() dto: ToggleFlagDto,
  ) {
    const { rows } = await this.db.query(
      `UPDATE feature_flags SET enabled = $2, updated_by = $3, updated_at = now()
       WHERE key = $1 RETURNING *`,
      [key, dto.enabled, req.admin!.sub],
    );
    if (!rows[0]) throw new NotFoundException({ code: 'FLAG_NOT_FOUND', message: 'Feature flag not found.' });
    await this.audit.log({
      actorAdminId: req.admin!.sub,
      actorRoleKeys: req.admin!.roles,
      action: 'flags.toggle',
      targetType: 'feature_flag',
      targetId: key,
      afterJson: { enabled: dto.enabled },
      ipAddress: req.ip ?? null,
    });
    return rows[0];
  }
}
