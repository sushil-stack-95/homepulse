import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from '../../infra/database.service';
import { TIER_DEFAULT_SEAT_LIMIT } from '../../common/utils/helpers';

export interface SchedulerStats {
  lastRunAt: string | null;
  pausedUsersResumed: number;
  guestsExpired: number;
  grantsActivated: number;
  grantsExpired: number;
  recordsPurged: number;
  lastError: string | null;
}

/**
 * Lightweight PostgreSQL-backed maintenance scheduler.
 * Runs every 60s inside the backend (in multi-instance prod, move triggers to BullMQ repeatable jobs).
 */
@Injectable()
export class MaintenanceSchedulerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MaintenanceSchedulerService.name);
  private timer: NodeJS.Timeout | null = null;
  private isRunning = false;

  public stats: SchedulerStats = {
    lastRunAt: null,
    pausedUsersResumed: 0,
    guestsExpired: 0,
    grantsActivated: 0,
    grantsExpired: 0,
    recordsPurged: 0,
    lastError: null,
  };

  constructor(private readonly db: DatabaseService) {}

  onModuleInit() {
    // Only auto-tick when DB is reachable; skip cleanly in test/offline dev
    this.timer = setInterval(() => {
      this.runTick().catch((err) => {
        this.stats.lastError = (err as Error).message;
      });
    }, 60_000);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async runTick(): Promise<SchedulerStats> {
    if (this.isRunning) return this.stats;
    this.isRunning = true;
    try {
      const ok = await this.db.healthCheck();
      if (!ok) return this.stats;

      // 1. Auto-resume users whose pause timer expired
      const resumed = await this.db.query(
        `UPDATE users
         SET sharing_status = 'active', paused_until = NULL, pause_reason = NULL, pause_note = NULL, updated_at = now()
         WHERE sharing_status = 'paused' AND paused_until IS NOT NULL AND paused_until <= now()`,
      );

      // 2. Auto-expire 24h guest passes
      const guests = await this.db.query(
        `UPDATE family_members
         SET membership_status = 'expired', removed_at = now(), removal_reason = 'guest_pass_expired'
         WHERE role = 'guest' AND membership_status = 'active' AND guest_expires_at <= now()`,
      );

      // 3. Activate scheduled manual plan grants
      const activated = await this.db.query<{ id: string; family_id: string; plan_tier: 'plus' | 'pro'; expires_at: string; seat_limit_override: number | null }>(
        `UPDATE plan_grants SET status = 'active'
         WHERE status = 'scheduled' AND starts_at <= now()
         RETURNING id, family_id, plan_tier, expires_at, seat_limit_override`,
      );
      for (const g of activated.rows) {
        await this.db.query(
          `UPDATE families SET plan_tier = $2, plan_source = 'admin_grant', plan_expires_at = $3, seat_limit = $4, updated_at = now()
           WHERE id = $1`,
          [g.family_id, g.plan_tier, g.expires_at, g.seat_limit_override ?? TIER_DEFAULT_SEAT_LIMIT[g.plan_tier]],
        );
      }

      // 4. Expire active manual plan grants and cleanly revert families to paid tier or free
      const expired = await this.db.query<{ id: string; family_id: string }>(
        `UPDATE plan_grants SET status = 'expired'
         WHERE status = 'active' AND expires_at <= now()
         RETURNING id, family_id`,
      );
      for (const g of expired.rows) {
        const paid = await this.db.query<{ plan_tier: 'plus' | 'pro'; provider: string; current_period_end: string }>(
          `SELECT plan_tier, provider, current_period_end FROM subscriptions
           WHERE family_id = $1 AND status = 'active' AND is_complimentary = false LIMIT 1`,
          [g.family_id],
        );
        const fb = paid.rows[0];
        await this.db.query(
          `UPDATE families
           SET plan_tier = $2, plan_source = $3, plan_expires_at = $4, seat_limit = $5, updated_at = now()
           WHERE id = $1 AND plan_source = 'admin_grant'`,
          [g.family_id, fb?.plan_tier ?? 'free', fb?.provider ?? 'free', fb?.current_period_end ?? null, TIER_DEFAULT_SEAT_LIMIT[fb?.plan_tier ?? 'free']],
        );
      }

      // 5. Purge expired TTL rows
      const [idem, hist, tlog] = await Promise.all([
        this.db.query(`DELETE FROM idempotency_keys WHERE expires_at <= now()`),
        this.db.query(`DELETE FROM location_history WHERE expires_at <= now()`),
        this.db.query(`DELETE FROM transparency_logs WHERE expires_at <= now()`),
      ]);

      // 6. Auto-ensure next month's location_history partition exists
      const nextMonth = new Date();
      nextMonth.setUTCDate(1);
      nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
      const afterNext = new Date(nextMonth);
      afterNext.setUTCMonth(afterNext.getUTCMonth() + 1);
      const partName = `location_history_${nextMonth.getUTCFullYear()}_${String(nextMonth.getUTCMonth() + 1).padStart(2, '0')}`;
      await this.db.query(
        `CREATE TABLE IF NOT EXISTS ${partName} PARTITION OF location_history
         FOR VALUES FROM ('${nextMonth.toISOString()}') TO ('${afterNext.toISOString()}')`,
      );

      const purged = (idem.rowCount ?? 0) + (hist.rowCount ?? 0) + (tlog.rowCount ?? 0);
      this.stats = {
        lastRunAt: new Date().toISOString(),
        pausedUsersResumed: this.stats.pausedUsersResumed + (resumed.rowCount ?? 0),
        guestsExpired: this.stats.guestsExpired + (guests.rowCount ?? 0),
        grantsActivated: this.stats.grantsActivated + (activated.rowCount ?? 0),
        grantsExpired: this.stats.grantsExpired + (expired.rowCount ?? 0),
        recordsPurged: this.stats.recordsPurged + purged,
        lastError: null,
      };

      if ((resumed.rowCount ?? 0) + (guests.rowCount ?? 0) + (expired.rowCount ?? 0) > 0) {
        this.logger.log(`Scheduler tick complete: resumed=${resumed.rowCount}, guests=${guests.rowCount}, expiredGrants=${expired.rowCount}`);
      }
      return this.stats;
    } finally {
      this.isRunning = false;
    }
  }
}
