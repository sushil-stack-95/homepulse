import { Injectable } from '@nestjs/common';
import { PoolClient } from 'pg';
import { DatabaseService } from '../../infra/database.service';

export interface AuditEntryInput {
  actorAdminId: string;
  actorRoleKeys: string[];
  action: string;
  targetType: string;
  targetId?: string | null;
  ticketRef?: string | null;
  reason?: string | null;
  beforeJson?: unknown;
  afterJson?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class AuditService {
  constructor(private readonly db: DatabaseService) {}

  async log(entry: AuditEntryInput, client?: PoolClient): Promise<void> {
    const sql = `INSERT INTO admin_audit_logs
       (actor_admin_id, actor_role_keys, action, target_type, target_id, ticket_ref, reason, before_json, after_json, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10::inet, $11)`;
    const params = [
      entry.actorAdminId,
      entry.actorRoleKeys,
      entry.action,
      entry.targetType,
      entry.targetId ?? null,
      entry.ticketRef ?? null,
      entry.reason ?? null,
      entry.beforeJson ? JSON.stringify(entry.beforeJson) : null,
      entry.afterJson ? JSON.stringify(entry.afterJson) : null,
      entry.ipAddress ?? null,
      entry.userAgent ?? null,
    ];
    if (client) {
      await client.query(sql, params);
    } else {
      await this.db.query(sql, params);
    }
  }
}
