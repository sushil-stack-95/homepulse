import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { DatabaseService } from '../../infra/database.service';
import { RedisService } from '../../infra/redis.service';
import { PushService } from '../../providers/push/push.service';
import { AuthenticatedRequest, ConsumerJwtGuard } from '../../common/guards/auth.guards';
import { computeSafetyReadiness } from '../../common/utils/helpers';

class UpdateStatusDto {
  @IsIn(['active', 'paused', 'offline', 'permission_off'])
  sharingStatus!: 'active' | 'paused' | 'offline' | 'permission_off';

  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(1440)
  pauseMinutes?: number;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  pauseReason?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  pauseNote?: string;
}

class RegisterDeviceDto {
  @IsString()
  deviceId!: string;

  @IsIn(['android', 'ios'])
  platform!: 'android' | 'ios';

  @IsOptional()
  @IsString()
  osVersion?: string;

  @IsOptional()
  @IsString()
  appVersion?: string;

  @IsOptional()
  @IsString()
  manufacturer?: string;

  @IsOptional()
  @IsString()
  pushToken?: string;

  @IsOptional()
  @IsBoolean()
  batteryOptExempt?: boolean;

  @IsOptional()
  @IsIn(['always', 'when_in_use', 'denied', 'unknown'])
  locationPermStatus?: string;

  @IsOptional()
  @IsIn(['granted', 'denied', 'unknown'])
  pushPermStatus?: string;

  @IsOptional()
  @IsIn(['granted', 'denied', 'not_applicable', 'unknown'])
  exactAlarmPermStatus?: string;
}

@ApiTags('Consumer Users')
@ApiBearerAuth()
@UseGuards(ConsumerJwtGuard)
@Controller('v1/user')
export class UsersController {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
    private readonly push: PushService,
  ) {}

  @Get('me')
  async getMe(@Req() req: AuthenticatedRequest) {
    const userId = req.consumer!.sub;
    const { rows } = await this.db.query(
      `SELECT id, name, email, phone, country_code, timezone, language, senior_mode,
              sharing_status, paused_until, pause_reason, pause_note, allow_loud_alarms, battery_pct
       FROM users WHERE id = $1`,
      [userId],
    );
    const devRes = await this.db.query(
      `SELECT platform, location_perm_status, push_perm_status, battery_opt_exempt, exact_alarm_perm_status, last_active_at
       FROM user_devices WHERE user_id = $1 AND revoked_at IS NULL ORDER BY last_active_at DESC LIMIT 1`,
      [userId],
    );
    const dev = devRes.rows[0]
      ? {
          platform: devRes.rows[0].platform as 'android' | 'ios',
          locationPermStatus: devRes.rows[0].location_perm_status,
          pushPermStatus: devRes.rows[0].push_perm_status,
          batteryOptExempt: devRes.rows[0].battery_opt_exempt,
          exactAlarmPermStatus: devRes.rows[0].exact_alarm_perm_status,
          lastActiveAt: devRes.rows[0].last_active_at,
        }
      : null;

    return {
      user: rows[0] ?? null,
      safetyReadiness: computeSafetyReadiness(dev),
    };
  }

  @Patch('status')
  async updateStatus(@Req() req: AuthenticatedRequest, @Body() dto: UpdateStatusDto) {
    const userId = req.consumer!.sub;
    const pausedUntil =
      dto.sharingStatus === 'paused' && dto.pauseMinutes
        ? new Date(Date.now() + dto.pauseMinutes * 60_000)
        : null;

    const { rows } = await this.db.query(
      `UPDATE users
       SET sharing_status = $2,
           paused_until = $3,
           pause_reason = $4,
           pause_note = $5,
           updated_at = now()
       WHERE id = $1
       RETURNING id, sharing_status, paused_until, pause_reason, pause_note`,
      [userId, dto.sharingStatus, pausedUntil, dto.pauseReason ?? null, dto.pauseNote ?? null],
    );
    return rows[0];
  }

  @Post('devices/register')
  async registerDevice(@Req() req: AuthenticatedRequest, @Body() dto: RegisterDeviceDto) {
    const userId = req.consumer!.sub;
    const { rows } = await this.db.query(
      `INSERT INTO user_devices
       (user_id, device_id, platform, os_version, app_version, manufacturer, push_token,
        battery_opt_exempt, location_perm_status, push_perm_status, exact_alarm_perm_status, last_active_at, revoked_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now(),NULL)
       ON CONFLICT (user_id, device_id) DO UPDATE SET
         os_version = EXCLUDED.os_version,
         app_version = EXCLUDED.app_version,
         manufacturer = EXCLUDED.manufacturer,
         push_token = COALESCE(EXCLUDED.push_token, user_devices.push_token),
         battery_opt_exempt = EXCLUDED.battery_opt_exempt,
         location_perm_status = EXCLUDED.location_perm_status,
         push_perm_status = EXCLUDED.push_perm_status,
         exact_alarm_perm_status = EXCLUDED.exact_alarm_perm_status,
         last_active_at = now(),
         revoked_at = NULL
       RETURNING id, platform, location_perm_status, push_perm_status, battery_opt_exempt, exact_alarm_perm_status, last_active_at`,
      [
        userId,
        dto.deviceId,
        dto.platform,
        dto.osVersion ?? null,
        dto.appVersion ?? null,
        dto.manufacturer ?? null,
        dto.pushToken ?? null,
        dto.batteryOptExempt ?? false,
        dto.locationPermStatus ?? 'unknown',
        dto.pushPermStatus ?? 'unknown',
        dto.exactAlarmPermStatus ?? 'unknown',
      ],
    );
    const d = rows[0];
    return {
      deviceId: d.id,
      safetyReadiness: computeSafetyReadiness({
        platform: d.platform,
        locationPermStatus: d.location_perm_status,
        pushPermStatus: d.push_perm_status,
        batteryOptExempt: d.battery_opt_exempt,
        exactAlarmPermStatus: d.exact_alarm_perm_status,
        lastActiveAt: d.last_active_at,
      }),
    };
  }

  /** GDPR Article 20 — Data Portability Export */
  @Get('export')
  async exportData(@Req() req: AuthenticatedRequest) {
    const userId = req.consumer!.sub;
    const [profile, memberships, alarms, medicines, transparency] = await Promise.all([
      this.db.query(`SELECT id, name, email, phone, country_code, timezone, language, created_at FROM users WHERE id = $1`, [userId]),
      this.db.query(`SELECT family_id, role, membership_status, joined_at FROM family_members WHERE user_id = $1`, [userId]),
      this.db.query(`SELECT id, type, message, trigger_at, is_loud FROM alarms WHERE created_by = $1`, [userId]),
      this.db.query(`SELECT id, label, dosage_note, schedule_cron, last_taken_at FROM medicine_reminders WHERE user_id = $1`, [userId]),
      this.db.query(`SELECT action, viewer_user_id, created_at FROM transparency_logs WHERE target_user_id = $1 ORDER BY created_at DESC LIMIT 200`, [userId]),
    ]);
    return {
      exportedAt: new Date().toISOString(),
      profile: profile.rows[0] ?? null,
      memberships: memberships.rows,
      alarms: alarms.rows,
      medicineReminders: medicines.rows,
      transparencyLogs: transparency.rows,
    };
  }

  /** GDPR/DPDP Soft Deletion (30-day recovery before hard purge) */
  @Delete('account')
  async deleteAccount(@Req() req: AuthenticatedRequest) {
    const userId = req.consumer!.sub;

    const ownerCheck = await this.db.query<{ family_id: string }>(
      `SELECT fm.family_id
       FROM family_members fm
       WHERE fm.user_id = $1 AND fm.role = 'owner' AND fm.membership_status = 'active'
         AND EXISTS (
           SELECT 1 FROM family_members other
           WHERE other.family_id = fm.family_id AND other.user_id <> $1 AND other.membership_status = 'active'
         )`,
      [userId],
    );
    if (ownerCheck.rows.length > 0) {
      throw new ConflictException({
        code: 'OWNER_TRANSFER_REQUIRED',
        message: 'Transfer ownership of your active family circle(s) before deleting your account.',
        details: { familyIds: ownerCheck.rows.map((r) => r.family_id) },
      });
    }

    await this.db.withTransaction(async (client) => {
      await client.query(
        `UPDATE users
         SET account_status = 'pending_deletion',
             sharing_status = 'offline',
             deletion_scheduled_at = now() + interval '30 days',
             updated_at = now()
         WHERE id = $1`,
        [userId],
      );
      await client.query(
        `UPDATE family_members SET membership_status = 'left', removed_at = now(), removal_reason = 'user_deleted_account'
         WHERE user_id = $1 AND membership_status IN ('active', 'pending_approval')`,
        [userId],
      );
      await client.query(`UPDATE user_devices SET revoked_at = now() WHERE user_id = $1`, [userId]);
    });

    await this.redis.revokeConsumerSessions(userId);
    await this.push.sendDataPush({
      tokens: [],
      type: 'FORCE_LOGOUT_WIPE',
      priority: 'high',
      data: { reason: 'removed' },
    });

    return { status: 'pending_deletion', graceDays: 30 };
  }
}
