import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpException,
  HttpStatus,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsInt, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import { DatabaseService } from '../../infra/database.service';
import { RedisService } from '../../infra/redis.service';
import { PushService } from '../../providers/push/push.service';
import { AuthenticatedRequest, ConsumerJwtGuard } from '../../common/guards/auth.guards';
import { TIER_MAX_SAFE_ZONES } from '../../common/utils/helpers';

class RequestPingDto {
  @IsString()
  familyId!: string;

  @IsString()
  targetUserId!: string;
}

class UpdateLocationDto {
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  lng!: number;

  @IsOptional()
  @IsNumber()
  accuracyM?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  batteryPct?: number;

  @IsOptional()
  @IsString()
  source?: 'ping' | 'trip' | 'sos' | 'zone' | 'auto';
}

class CreateSafeZoneDto {
  @IsString()
  familyId!: string;

  @IsString()
  name!: string;

  @IsNumber()
  lat!: number;

  @IsNumber()
  lng!: number;

  @IsInt()
  @Min(50)
  @Max(5000)
  radiusMeters!: number;
}

@ApiTags('Consumer Location & Safe Zones')
@ApiBearerAuth()
@UseGuards(ConsumerJwtGuard)
@Controller('v1')
export class LocationController {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
    private readonly push: PushService,
  ) {}

  @Post('location/request')
  async requestPing(@Req() req: AuthenticatedRequest, @Body() dto: RequestPingDto) {
    const requesterId = req.consumer!.sub;

    const membership = await this.db.query<{ cnt: string }>(
      `SELECT count(*)::text AS cnt FROM family_members
       WHERE family_id = $1 AND user_id = ANY($2::uuid[]) AND membership_status = 'active'`,
      [dto.familyId, [requesterId, dto.targetUserId]],
    );
    if (Number(membership.rows[0].cnt) < 2 && requesterId !== dto.targetUserId) {
      throw new ForbiddenException({ code: 'NOT_FAMILY_MEMBER', message: 'Both users must be active in this family.' });
    }

    const cooldownKey = `ping_cd:${requesterId}:${dto.targetUserId}`;
    if (await this.redis.get(cooldownKey)) {
      throw new HttpException(
        { code: 'COOLDOWN_ACTIVE', message: 'Please wait 30 seconds before pinging again.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const targetRes = await this.db.query<{
      name: string;
      sharing_status: string;
      paused_until: string | null;
      pause_reason: string | null;
      pause_note: string | null;
    }>(
      `SELECT name, sharing_status, paused_until, pause_reason, pause_note FROM users WHERE id = $1`,
      [dto.targetUserId],
    );
    const target = targetRes.rows[0];
    if (!target) throw new BadRequestException({ code: 'USER_NOT_FOUND', message: 'Target user not found.' });

    if (target.sharing_status === 'paused') {
      return {
        status: 'USER_PAUSED',
        pausedUntil: target.paused_until,
        pauseReason: target.pause_reason,
        pauseNote: target.pause_note,
      };
    }

    // Record transparency log (Core Pillar!)
    await this.db.query(
      `INSERT INTO transparency_logs (family_id, viewer_user_id, target_user_id, action, expires_at)
       VALUES ($1, $2, $3, 'ping_requested', now() + interval '30 days')`,
      [dto.familyId, requesterId, dto.targetUserId],
    );

    const tokenRes = await this.db.query<{ push_token: string }>(
      `SELECT push_token FROM user_devices WHERE user_id = $1 AND revoked_at IS NULL AND push_token IS NOT NULL`,
      [dto.targetUserId],
    );

    const pushResult = await this.push.sendDataPush({
      tokens: tokenRes.rows.map((r) => r.push_token),
      type: 'LOCATION_PING',
      priority: 'high',
      data: {
        request_id: `req_${Date.now()}`,
        family_id: dto.familyId,
      },
    });

    await this.redis.set(cooldownKey, '1', 30);
    return { status: 'PING_SENT', push: pushResult };
  }

  @Post('location/update')
  async updateLocation(@Req() req: AuthenticatedRequest, @Body() dto: UpdateLocationDto) {
    const userId = req.consumer!.sub;
    const source = dto.source ?? 'ping';
    const zoneEvents: Array<{ zoneName: string; eventType: 'enter' | 'exit' }> = [];
    let lowBatteryAlertSent = false;

    await this.db.withTransaction(async (client) => {
      const prevRes = await client.query<{ name: string; battery_pct: number | null }>(
        `SELECT name, battery_pct FROM users WHERE id = $1`,
        [userId],
      );
      const userName = prevRes.rows[0]?.name ?? 'Family Member';
      const prevBattery = prevRes.rows[0]?.battery_pct;

      await client.query(
        `UPDATE users
         SET last_location = ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography,
             last_location_accuracy = $4,
             battery_pct = COALESCE($5, battery_pct),
             last_location_at = now(),
             updated_at = now()
         WHERE id = $1`,
        [userId, dto.lng, dto.lat, dto.accuracyM ?? null, dto.batteryPct ?? null],
      );
      await client.query(
        `INSERT INTO location_history (user_id, point, accuracy_m, battery_pct, source, expires_at)
         VALUES ($1, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography, $4, $5, $6, now() + interval '30 days')`,
        [userId, dto.lng, dto.lat, dto.accuracyM ?? null, dto.batteryPct ?? null, source],
      );

      // PostGIS Safe Zone Enter/Exit Detection
      const zones = await client.query<{
        id: string;
        family_id: string;
        name: string;
        notify_on_enter: boolean;
        notify_on_exit: boolean;
        is_inside: boolean;
      }>(
        `SELECT sz.id, sz.family_id, sz.name, sz.notify_on_enter, sz.notify_on_exit,
                ST_DWithin(sz.center, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography, sz.radius_meters) AS is_inside
         FROM safe_zones sz
         JOIN family_members fm ON fm.family_id = sz.family_id
         WHERE fm.user_id = $1 AND fm.membership_status = 'active' AND sz.is_active = true`,
        [userId, dto.lng, dto.lat],
      );

      for (const z of zones.rows) {
        const lastEvt = await client.query<{ event_type: 'enter' | 'exit' }>(
          `SELECT event_type FROM safe_zone_events WHERE safe_zone_id = $1 AND user_id = $2 ORDER BY occurred_at DESC LIMIT 1`,
          [z.id, userId],
        );
        const prevInside = lastEvt.rows[0]?.event_type === 'enter';
        if (z.is_inside && !prevInside && z.notify_on_enter) {
          await client.query(
            `INSERT INTO safe_zone_events (safe_zone_id, user_id, event_type) VALUES ($1, $2, 'enter')`,
            [z.id, userId],
          );
          zoneEvents.push({ zoneName: z.name, eventType: 'enter' });
        } else if (!z.is_inside && prevInside && z.notify_on_exit) {
          await client.query(
            `INSERT INTO safe_zone_events (safe_zone_id, user_id, event_type) VALUES ($1, $2, 'exit')`,
            [z.id, userId],
          );
          zoneEvents.push({ zoneName: z.name, eventType: 'exit' });
        }
      }

      // Low-Battery Opportunistic Alert (<20% Plus/Pro, <10% Pro)
      if (
        typeof dto.batteryPct === 'number' &&
        (dto.batteryPct < 20 && (prevBattery === null || prevBattery >= 20))
      ) {
        const paidFam = await client.query<{ id: string }>(
          `SELECT f.id FROM families f JOIN family_members fm ON fm.family_id = f.id
           WHERE fm.user_id = $1 AND fm.membership_status = 'active' AND f.plan_tier IN ('plus', 'pro') LIMIT 1`,
          [userId],
        );
        if (paidFam.rows[0]) {
          const tokens = await client.query<{ push_token: string }>(
            `SELECT DISTINCT ud.push_token FROM user_devices ud
             JOIN family_members fm ON fm.user_id = ud.user_id
             WHERE fm.family_id = $1 AND fm.user_id <> $2 AND fm.membership_status = 'active'
               AND ud.revoked_at IS NULL AND ud.push_token IS NOT NULL`,
            [paidFam.rows[0].id, userId],
          );
          if (tokens.rows.length > 0) {
            await this.push.sendDataPush({
              tokens: tokens.rows.map((t) => t.push_token),
              type: 'PLAN_UPDATED',
              priority: 'high',
              data: { alert: 'LOW_BATTERY', user_name: userName, battery_pct: String(dto.batteryPct) },
            });
          }
          lowBatteryAlertSent = true;
        }
      }
    });

    return { updated: true, capturedAt: new Date().toISOString(), zoneEvents, lowBatteryAlertSent };
  }

  @Get('location/history')
  async getLocationHistory(
    @Req() req: AuthenticatedRequest,
    @Query('familyId') familyId: string,
    @Query('targetUserId') targetUserId: string,
  ) {
    const viewerId = req.consumer!.sub;
    const famRes = await this.db.query<{ plan_tier: 'free' | 'plus' | 'pro' }>(
      `SELECT f.plan_tier FROM families f
       JOIN family_members fm ON fm.family_id = f.id
       WHERE f.id = $1 AND fm.user_id = $2 AND fm.membership_status = 'active'`,
      [familyId, viewerId],
    );
    if (!famRes.rows[0]) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Not a member of this family.' });

    const tier = famRes.rows[0].plan_tier;
    if (tier === 'free') {
      throw new ForbiddenException({
        code: 'UPGRADE_REQUIRED',
        message: 'Location history requires Plus (7 days) or Pro (30 days).',
      });
    }
    const days = tier === 'pro' ? 30 : 7;

    await this.db.query(
      `INSERT INTO transparency_logs (family_id, viewer_user_id, target_user_id, action, expires_at)
       VALUES ($1, $2, $3, 'history_viewed', now() + interval '30 days')`,
      [familyId, viewerId, targetUserId],
    );

    const { rows } = await this.db.query(
      `SELECT id, ST_Y(point::geometry) AS lat, ST_X(point::geometry) AS lng,
              accuracy_m, battery_pct, source, captured_at
       FROM location_history
       WHERE user_id = $1 AND captured_at >= now() - ($2 || ' days')::interval
       ORDER BY captured_at DESC LIMIT 200`,
      [targetUserId, days],
    );
    return { tier, retentionDays: days, points: rows };
  }

  @Get('transparency-logs')
  async getTransparencyLogs(@Req() req: AuthenticatedRequest) {
    const { rows } = await this.db.query(
      `SELECT tl.id, tl.action, tl.created_at, u.name AS viewer_name, tl.family_id
       FROM transparency_logs tl
       LEFT JOIN users u ON u.id = tl.viewer_user_id
       WHERE tl.target_user_id = $1 AND tl.expires_at > now()
       ORDER BY tl.created_at DESC LIMIT 100`,
      [req.consumer!.sub],
    );
    return rows;
  }

  @Get('safe-zones')
  async listSafeZones(@Req() req: AuthenticatedRequest, @Query('familyId') familyId: string) {
    const member = await this.db.query(
      `SELECT 1 FROM family_members WHERE family_id = $1 AND user_id = $2 AND membership_status = 'active'`,
      [familyId, req.consumer!.sub],
    );
    if (!member.rows[0]) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Not a member of this family.' });
    const { rows } = await this.db.query(
      `SELECT id, family_id, name, radius_meters, notify_on_enter, notify_on_exit,
              ST_Y(center::geometry) AS lat, ST_X(center::geometry) AS lng
       FROM safe_zones WHERE family_id = $1 AND is_active = true`,
      [familyId],
    );
    return rows;
  }

  @Post('safe-zones')
  async createSafeZone(@Req() req: AuthenticatedRequest, @Body() dto: CreateSafeZoneDto) {
    const famRes = await this.db.query<{ plan_tier: 'free' | 'plus' | 'pro' }>(
      `SELECT f.plan_tier FROM families f
       JOIN family_members fm ON fm.family_id = f.id
       WHERE f.id = $1 AND fm.user_id = $2 AND fm.membership_status = 'active'`,
      [dto.familyId, req.consumer!.sub],
    );
    if (!famRes.rows[0]) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Not a member of this family.' });

    const countRes = await this.db.query<{ cnt: string }>(
      `SELECT count(*)::text AS cnt FROM safe_zones WHERE family_id = $1 AND is_active = true`,
      [dto.familyId],
    );
    const maxZones = TIER_MAX_SAFE_ZONES[famRes.rows[0].plan_tier];
    if (Number(countRes.rows[0].cnt) >= maxZones) {
      throw new ForbiddenException({
        code: 'SAFE_ZONE_LIMIT',
        message: `Your ${famRes.rows[0].plan_tier} plan allows up to ${maxZones} safe zone(s).`,
      });
    }

    const { rows } = await this.db.query(
      `INSERT INTO safe_zones (family_id, name, center, radius_meters, created_by)
       VALUES ($1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography, $5, $6)
       RETURNING id, family_id, name, radius_meters`,
      [dto.familyId, dto.name, dto.lng, dto.lat, dto.radiusMeters, req.consumer!.sub],
    );
    return rows[0];
  }
}
