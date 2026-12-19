import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  Req,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsIn, IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';
import { DatabaseService } from '../../infra/database.service';
import { RedisService } from '../../infra/redis.service';
import { SmsRegion, SmsRouterService } from '../../providers/sms/sms-gateway';
import { PushService } from '../../providers/push/push.service';
import { IdempotencyService } from '../../common/services/idempotency.service';
import { AuthenticatedRequest, ConsumerJwtGuard } from '../../common/guards/auth.guards';
import { TIER_CLOUD_SMS_QUOTA } from '../../common/utils/helpers';

class CreateAlarmDto {
  @IsOptional()
  @IsString()
  familyId?: string;

  @IsIn(['own', 'shared'])
  type!: 'own' | 'shared';

  @IsString()
  @MaxLength(200)
  message!: string;

  @IsString()
  triggerAt!: string;

  @IsOptional()
  @IsBoolean()
  isLoud?: boolean;

  @IsOptional()
  @IsArray()
  targetUserIds?: string[];
}

class RespondAlarmDto {
  @IsIn(['done', 'snoozed'])
  status!: 'done' | 'snoozed';
}

class TriggerSosDto {
  @IsString()
  familyId!: string;

  @IsOptional()
  @IsNumber()
  lat?: number;

  @IsOptional()
  @IsNumber()
  lng?: number;
}

class CreateMedicineDto {
  @IsOptional()
  @IsString()
  familyId?: string;

  @IsString()
  @MaxLength(120)
  label!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  dosageNote?: string;

  @IsString()
  scheduleCron!: string;

  @IsOptional()
  @IsBoolean()
  notifyCaregiversOnMiss?: boolean;

  @IsOptional()
  @IsArray()
  caregiverUserIds?: string[];
}

class StartTripDto {
  @IsString()
  familyId!: string;

  @IsNumber()
  destLat!: number;

  @IsNumber()
  destLng!: number;

  @IsOptional()
  @IsString()
  destinationLabel?: string;

  @IsString()
  etaAt!: string;

  @IsOptional()
  @IsArray()
  watcherUserIds?: string[];
}

class RingPhoneDto {
  @IsString()
  familyId!: string;

  @IsString()
  targetUserId!: string;
}

class UnplannedStopDto {
  @IsString()
  familyId!: string;

  @IsIn(['self_prompt', 'escalate'])
  stage!: 'self_prompt' | 'escalate';

  @IsOptional()
  @IsNumber()
  stationaryMinutes?: number;
}

@ApiTags('Consumer Safety & Alarms')
@ApiBearerAuth()
@UseGuards(ConsumerJwtGuard)
@Controller('v1')
export class SafetyController {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
    private readonly sms: SmsRouterService,
    private readonly push: PushService,
    private readonly idempotency: IdempotencyService,
  ) {}

  @Get('alarms')
  async listAlarms(@Req() req: AuthenticatedRequest, @Query('familyId') familyId?: string) {
    const userId = req.consumer!.sub;
    const { rows } = await this.db.query(
      `SELECT id, family_id, type, message, trigger_at, is_loud, status_by_user
       FROM alarms
       WHERE (created_by = $1 OR $1 = ANY(target_user_ids))
         AND ($2::uuid IS NULL OR family_id = $2::uuid)
       ORDER BY trigger_at DESC LIMIT 50`,
      [userId, familyId ?? null],
    );
    return rows;
  }

  @Post('alarms')
  async createAlarm(
    @Req() req: AuthenticatedRequest,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: CreateAlarmDto,
  ) {
    const cached = await this.idempotency.find(idempotencyKey);
    if (cached) return cached.responseBody;

    const userId = req.consumer!.sub;
    const targets = dto.targetUserIds ?? [userId];
    const statusMap: Record<string, string> = {};
    for (const tid of targets) statusMap[tid] = 'pending';

    const { rows } = await this.db.query(
      `INSERT INTO alarms (family_id, created_by, target_user_ids, type, message, trigger_at, is_loud, status_by_user)
       VALUES ($1, $2, $3::uuid[], $4, $5, $6::timestamptz, $7, $8::jsonb)
       RETURNING id, family_id, type, message, trigger_at, is_loud, status_by_user`,
      [dto.familyId ?? null, userId, targets, dto.type, dto.message, dto.triggerAt, dto.isLoud ?? false, JSON.stringify(statusMap)],
    );

    if (dto.type === 'shared') {
      const tokens = await this.db.query<{ push_token: string }>(
        `SELECT push_token FROM user_devices WHERE user_id = ANY($1::uuid[]) AND revoked_at IS NULL AND push_token IS NOT NULL`,
        [targets],
      );
      await this.push.sendDataPush({
        tokens: tokens.rows.map((r) => r.push_token),
        type: 'SHARED_ALARM',
        priority: 'high',
        data: { alarm_id: rows[0].id, message: dto.message, is_loud: String(Boolean(dto.isLoud)) },
      });
    }

    await this.idempotency.save(idempotencyKey, userId, 'POST /v1/alarms', 201, rows[0]);
    return rows[0];
  }

  @Patch('alarms/:id/respond')
  async respondAlarm(
    @Req() req: AuthenticatedRequest,
    @Param('id') alarmId: string,
    @Body() dto: RespondAlarmDto,
  ) {
    const userId = req.consumer!.sub;
    const { rows } = await this.db.query(
      `UPDATE alarms
       SET status_by_user = jsonb_set(status_by_user, ARRAY[$2::text], to_jsonb($3::text))
       WHERE id = $1
       RETURNING id, status_by_user`,
      [alarmId, userId, dto.status],
    );
    return rows[0] ?? null;
  }

  @Post('sos/trigger')
  async triggerSos(
    @Req() req: AuthenticatedRequest,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: TriggerSosDto,
  ) {
    const cached = await this.idempotency.find(idempotencyKey);
    if (cached) return cached.responseBody;

    const userId = req.consumer!.sub;
    const famRes = await this.db.query<{
      plan_tier: 'free' | 'plus' | 'pro';
      region: SmsRegion;
      sms_bonus_credits: number;
    }>(
      `SELECT f.plan_tier, f.region, f.sms_bonus_credits
       FROM families f
       JOIN family_members fm ON fm.family_id = f.id
       WHERE f.id = $1 AND fm.user_id = $2 AND fm.membership_status = 'active'`,
      [dto.familyId, userId],
    );
    const family = famRes.rows[0];
    if (!family) {
      throw new ForbiddenException({ code: 'NOT_FAMILY_MEMBER', message: 'Active family membership required.' });
    }

    // Pause Override: SOS automatically re-activates triggering user's sharing
    const userRes = await this.db.query<{ name: string }>(
      `UPDATE users SET sharing_status = 'active', paused_until = NULL, updated_at = now()
       WHERE id = $1 RETURNING name`,
      [userId],
    );
    const senderName = userRes.rows[0]?.name ?? 'Family Member';

    const incRes = await this.db.query<{ id: string }>(
      `INSERT INTO sos_incidents (family_id, triggered_by, location_point)
       VALUES ($1, $2, CASE WHEN $3::float IS NOT NULL AND $4::float IS NOT NULL
         THEN ST_SetSRID(ST_MakePoint($4::float, $3::float), 4326)::geography ELSE NULL END)
       RETURNING id`,
      [dto.familyId, userId, dto.lat ?? null, dto.lng ?? null],
    );
    const incidentId = incRes.rows[0].id;

    // Fetch other active family members' push tokens & phone numbers
    const membersRes = await this.db.query<{ id: string; phone: string | null }>(
      `SELECT u.id, u.phone FROM family_members fm
       JOIN users u ON u.id = fm.user_id
       WHERE fm.family_id = $1 AND fm.user_id <> $2 AND fm.membership_status = 'active'`,
      [dto.familyId, userId],
    );
    const memberIds = membersRes.rows.map((m) => m.id);
    const tokensRes = memberIds.length
      ? await this.db.query<{ push_token: string }>(
          `SELECT push_token FROM user_devices WHERE user_id = ANY($1::uuid[]) AND revoked_at IS NULL AND push_token IS NOT NULL`,
          [memberIds],
        )
      : { rows: [] };

    const pushOut = await this.push.sendDataPush({
      tokens: tokensRes.rows.map((r) => r.push_token),
      type: 'SOS_ALERT',
      priority: 'high',
      data: {
        incident_id: incidentId,
        family_id: dto.familyId,
        triggered_by_name: senderName,
        lat: String(dto.lat ?? ''),
        lng: String(dto.lng ?? ''),
      },
    });

    // Check per-region Cloud SMS kill-switch flag
    const flagKey =
      family.region === 'IN' ? 'sms_cloud_in_enabled' : family.region === 'US' ? 'sms_cloud_us_enabled' : 'sms_cloud_eu_enabled';
    const flagRes = await this.db.query<{ enabled: boolean }>(`SELECT enabled FROM feature_flags WHERE key = $1`, [flagKey]);
    const smsEnabled = flagRes.rows[0]?.enabled ?? true;

    let smsSent = 0;
    let totalCost = 0;
    const quota = TIER_CLOUD_SMS_QUOTA[family.plan_tier] + family.sms_bonus_credits;
    const mapsUrl = dto.lat && dto.lng ? `https://maps.google.com/?q=${dto.lat},${dto.lng}` : 'Location unavailable';

    if (smsEnabled && quota > 0) {
      for (const m of membersRes.rows) {
        if (!m.phone) continue;
        const result = await this.sms.sendSosSms({
          toE164: m.phone,
          region: family.region,
          senderName,
          mapsUrl,
          templateKey: 'sos_alert',
        });
        smsSent++;
        totalCost += result.costMinorUnits;
        await this.db.query(
          `INSERT INTO sms_usage_ledger
           (family_id, sos_incident_id, channel, provider, region, units_used, cost_minor_units, currency, bucket, delivery_status, provider_msg_id)
           VALUES ($1, $2, 'sms', $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            dto.familyId,
            incidentId,
            result.provider,
            family.region,
            result.units,
            result.costMinorUnits,
            result.currency,
            TIER_CLOUD_SMS_QUOTA[family.plan_tier] > 0 ? 'plan_quota' : 'admin_bonus',
            result.deliveryStatus,
            result.providerMsgId,
          ],
        );
      }
    } else if (!smsEnabled) {
      throw new ServiceUnavailableException({
        code: 'KILL_SWITCH_ACTIVE',
        message: 'Cloud SMS temporarily paused in this region; Siren Push was sent. Use Assisted SMS Fallback.',
      });
    }

    await this.db.query(
      `UPDATE sos_incidents SET push_sent_count = $2, cloud_sms_sent_count = $3, sms_cost_minor_units = $4 WHERE id = $1`,
      [incidentId, pushOut.sentCount, smsSent, totalCost],
    );

    const response = {
      incidentId,
      status: 'active',
      pushSentCount: pushOut.sentCount,
      cloudSmsSentCount: smsSent,
      assistedSmsFallbackRequired: smsSent === 0,
    };
    await this.idempotency.save(idempotencyKey, userId, 'POST /v1/sos/trigger', 201, response);
    return response;
  }

  @Post('sos/:id/safe-now')
  async resolveSos(@Req() req: AuthenticatedRequest, @Param('id') incidentId: string) {
    const { rows } = await this.db.query(
      `UPDATE sos_incidents SET status = 'resolved', resolved_at = now(), acknowledged_by = $2
       WHERE id = $1 RETURNING id, status, resolved_at`,
      [incidentId, req.consumer!.sub],
    );
    return rows[0] ?? null;
  }

  @Post('sos/:id/acknowledge')
  async acknowledgeSos(@Req() req: AuthenticatedRequest, @Param('id') incidentId: string) {
    const { rows } = await this.db.query(
      `UPDATE sos_incidents SET status = 'acknowledged', acknowledged_by = $2
       WHERE id = $1 AND status = 'active' RETURNING id, status, acknowledged_by`,
      [incidentId, req.consumer!.sub],
    );
    return rows[0] ?? null;
  }

  @Get('medicine-reminders')
  async listMedicine(@Req() req: AuthenticatedRequest) {
    const { rows } = await this.db.query(
      `SELECT id, family_id, label, dosage_note, schedule_cron, timezone,
              notify_caregivers_on_miss, grace_minutes, last_taken_at, is_active
       FROM medicine_reminders WHERE user_id = $1 AND is_active = true ORDER BY created_at DESC`,
      [req.consumer!.sub],
    );
    return rows;
  }

  @Post('medicine-reminders')
  async createMedicine(@Req() req: AuthenticatedRequest, @Body() dto: CreateMedicineDto) {
    const userId = req.consumer!.sub;
    if (dto.notifyCaregiversOnMiss) {
      await this.db.query(
        `UPDATE users SET health_data_consent_at = COALESCE(health_data_consent_at, now()) WHERE id = $1`,
        [userId],
      );
    }
    const { rows } = await this.db.query(
      `INSERT INTO medicine_reminders
       (user_id, family_id, label, dosage_note, schedule_cron, notify_caregivers_on_miss, caregiver_user_ids)
       VALUES ($1, $2, $3, $4, $5, $6, $7::uuid[])
       RETURNING *`,
      [
        userId,
        dto.familyId ?? null,
        dto.label,
        dto.dosageNote ?? null,
        dto.scheduleCron,
        dto.notifyCaregiversOnMiss ?? false,
        dto.caregiverUserIds ?? [],
      ],
    );
    return rows[0];
  }

  @Patch('medicine-reminders/:id/taken')
  async markMedicineTaken(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const { rows } = await this.db.query(
      `UPDATE medicine_reminders SET last_taken_at = now(), updated_at = now()
       WHERE id = $1 AND user_id = $2 RETURNING id, last_taken_at`,
      [id, req.consumer!.sub],
    );
    return rows[0] ?? null;
  }

  @Get('trips')
  async listTrips(@Req() req: AuthenticatedRequest, @Query('familyId') familyId: string) {
    const { rows } = await this.db.query(
      `SELECT id, user_id, destination_label, ST_Y(destination_point::geometry) AS dest_lat,
              ST_X(destination_point::geometry) AS dest_lng, eta_at, status, started_at, ended_at
       FROM live_trips WHERE family_id = $1 ORDER BY started_at DESC LIMIT 30`,
      [familyId],
    );
    return rows;
  }

  @Post('trips/start')
  async startTrip(@Req() req: AuthenticatedRequest, @Body() dto: StartTripDto) {
    const { rows } = await this.db.query(
      `INSERT INTO live_trips (family_id, user_id, watcher_user_ids, destination_point, destination_label, eta_at)
       VALUES ($1, $2, $3::uuid[], ST_SetSRID(ST_MakePoint($5, $4), 4326)::geography, $6, $7::timestamptz)
       RETURNING id, family_id, destination_label, eta_at, status, started_at`,
      [dto.familyId, req.consumer!.sub, dto.watcherUserIds ?? [], dto.destLat, dto.destLng, dto.destinationLabel ?? null, dto.etaAt],
    );
    return rows[0];
  }

  @Patch('trips/:id/complete')
  async completeTrip(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const { rows } = await this.db.query(
      `UPDATE live_trips SET status = 'arrived', ended_at = now()
       WHERE id = $1 AND user_id = $2 RETURNING id, status, ended_at`,
      [id, req.consumer!.sub],
    );
    return rows[0] ?? null;
  }

  /** Ring My Phone — 3/day cap on Free, Unlimited (rate-limited) on Plus/Pro */
  @Post('safety/ring')
  async ringPhone(@Req() req: AuthenticatedRequest, @Body() dto: RingPhoneDto) {
    const callerId = req.consumer!.sub;
    const famRes = await this.db.query<{ plan_tier: 'free' | 'plus' | 'pro' }>(
      `SELECT f.plan_tier FROM families f
       JOIN family_members fm ON fm.family_id = f.id
       WHERE f.id = $1 AND fm.user_id = $2 AND fm.membership_status = 'active'`,
      [dto.familyId, callerId],
    );
    if (!famRes.rows[0]) {
      throw new ForbiddenException({ code: 'NOT_FAMILY_MEMBER', message: 'Not an active member of this circle.' });
    }

    const dayKey = `ring_cnt:${callerId}:${new Date().toISOString().slice(0, 10)}`;
    const used = Number((await this.redis.get(dayKey)) ?? '0');
    if (famRes.rows[0].plan_tier === 'free' && used >= 3) {
      throw new ForbiddenException({
        code: 'RING_LIMIT_REACHED',
        message: 'Free tier allows 3 Ring My Phone requests per day. Upgrade to Plus/Pro for unlimited.',
      });
    }

    const tokens = await this.db.query<{ push_token: string }>(
      `SELECT push_token FROM user_devices WHERE user_id = $1 AND revoked_at IS NULL AND push_token IS NOT NULL`,
      [dto.targetUserId],
    );
    const pushOut = await this.push.sendDataPush({
      tokens: tokens.rows.map((t) => t.push_token),
      type: 'SHARED_ALARM',
      priority: 'high',
      data: { kind: 'RING_MY_PHONE', family_id: dto.familyId, is_loud: 'true' },
    });
    await this.redis.set(dayKey, String(used + 1), 86_400);
    return { status: 'RING_SENT', usedToday: used + 1, push: pushOut };
  }

  /** 2-Step Unplanned Stop Check-in */
  @Post('safety/unplanned-stop')
  async unplannedStop(@Req() req: AuthenticatedRequest, @Body() dto: UnplannedStopDto) {
    const userId = req.consumer!.sub;
    if (dto.stage === 'self_prompt') {
      return { stage: 'self_prompt', prompt: 'Sab theek hai? / Are you okay?', graceSeconds: 180 };
    }
    const tokens = await this.db.query<{ push_token: string }>(
      `SELECT DISTINCT ud.push_token FROM user_devices ud
       JOIN family_members fm ON fm.user_id = ud.user_id
       WHERE fm.family_id = $1 AND fm.user_id <> $2 AND fm.membership_status = 'active'
         AND ud.revoked_at IS NULL AND ud.push_token IS NOT NULL`,
      [dto.familyId, userId],
    );
    const pushOut = await this.push.sendDataPush({
      tokens: tokens.rows.map((t) => t.push_token),
      type: 'SOS_ALERT',
      priority: 'high',
      data: {
        kind: 'UNPLANNED_STOP',
        family_id: dto.familyId,
        stationary_minutes: String(dto.stationaryMinutes ?? 15),
      },
    });
    return { stage: 'escalated', alertedDevices: pushOut.sentCount };
  }
}
