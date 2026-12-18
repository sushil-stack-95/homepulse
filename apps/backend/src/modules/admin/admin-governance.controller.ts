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
import { IsBoolean, IsIn, IsString } from 'class-validator';
import { DatabaseService } from '../../infra/database.service';
import { AuditService } from '../audit/audit.service';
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

@ApiTags('Admin Governance, Approvals, Audit & Flags')
@ApiBearerAuth()
@UseGuards(AdminJwtGuard, PermissionsGuard)
@Controller('v1/admin')
export class AdminGovernanceController {
  constructor(
    private readonly db: DatabaseService,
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
    const arRes = await this.db.query<{ requested_by: string; status: string; action_type: string; target_id: string }>(
      `SELECT requested_by, status, action_type, target_id FROM admin_approval_requests WHERE id = $1`,
      [id],
    );
    const ar = arRes.rows[0];
    if (!ar) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Approval request not found.' });
    if (ar.status !== 'pending') throw new BadRequestException({ code: 'ALREADY_RESOLVED', message: 'Request already resolved.' });
    if (ar.requested_by === req.admin!.sub) {
      throw new BadRequestException({ code: 'MAKER_CHECKER_VIOLATION', message: 'Requester cannot approve their own request.' });
    }

    await this.db.query(
      `UPDATE admin_approval_requests SET status = $2, approved_by = $3, resolved_at = now() WHERE id = $1`,
      [id, dto.decision, req.admin!.sub],
    );
    await this.audit.log({
      actorAdminId: req.admin!.sub,
      actorRoleKeys: req.admin!.roles,
      action: `approval.${dto.decision}`,
      targetType: ar.action_type,
      targetId: ar.target_id,
      reason: dto.reason,
      ipAddress: req.ip ?? null,
    });
    return { id, status: dto.decision };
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
