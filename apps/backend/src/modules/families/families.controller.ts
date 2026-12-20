import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { DatabaseService } from '../../infra/database.service';
import { AuthenticatedRequest, ConsumerJwtGuard } from '../../common/guards/auth.guards';
import { generateInviteCode } from '../../common/utils/helpers';

class CreateFamilyDto {
  @IsString()
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @IsIn(['IN', 'US', 'EU', 'UK'])
  region?: 'IN' | 'US' | 'EU' | 'UK';
}

class JoinFamilyDto {
  @IsString()
  inviteCode!: string;
}

class TransferOwnerDto {
  @IsString()
  newOwnerUserId!: string;
}

@ApiTags('Consumer Families')
@ApiBearerAuth()
@UseGuards(ConsumerJwtGuard)
@Controller('v1/families')
export class FamiliesController {
  constructor(private readonly db: DatabaseService) {}

  @Get()
  async listMine(@Req() req: AuthenticatedRequest) {
    const { rows } = await this.db.query(
      `SELECT f.id, f.name, f.region, f.status, f.plan_tier, f.plan_source, f.plan_expires_at,
              f.seat_limit, f.invite_code, f.invite_expires_at, fm.role, fm.membership_status
       FROM family_members fm
       JOIN families f ON f.id = fm.family_id
       WHERE fm.user_id = $1 AND fm.membership_status IN ('active', 'pending_approval')
       ORDER BY fm.created_at DESC`,
      [req.consumer!.sub],
    );
    return rows;
  }

  @Post()
  async create(@Req() req: AuthenticatedRequest, @Body() dto: CreateFamilyDto) {
    const userId = req.consumer!.sub;
    const inviteCode = generateInviteCode(8);
    return this.db.withTransaction(async (client) => {
      const famRes = await client.query(
        `INSERT INTO families (name, region, invite_code, invite_expires_at)
         VALUES ($1, $2, $3, now() + interval '24 hours')
         RETURNING id, name, region, plan_tier, seat_limit, invite_code, invite_expires_at`,
        [dto.name, dto.region ?? 'IN', inviteCode],
      );
      const family = famRes.rows[0];
      await client.query(
        `INSERT INTO family_members (family_id, user_id, role, membership_status, added_by_type, added_by_id, joined_at)
         VALUES ($1, $2, 'owner', 'active', 'owner', $2, now())`,
        [family.id, userId],
      );
      return family;
    });
  }

  @Post('join')
  async joinByCode(@Req() req: AuthenticatedRequest, @Body() dto: JoinFamilyDto) {
    const userId = req.consumer!.sub;
    const famRes = await this.db.query<{
      id: string;
      seat_limit: number;
      status: string;
      invite_expires_at: string;
    }>(
      `SELECT id, seat_limit, status, invite_expires_at FROM families WHERE invite_code = $1`,
      [dto.inviteCode.trim().toUpperCase()],
    );
    const family = famRes.rows[0];
    if (!family || family.status !== 'active') {
      throw new BadRequestException({ code: 'INVALID_INVITE', message: 'Invalid or inactive invite code.' });
    }
    if (family.invite_expires_at && new Date(family.invite_expires_at) < new Date()) {
      throw new BadRequestException({ code: 'INVITE_EXPIRED', message: 'Invite code has expired. Ask owner for a new one.' });
    }

    const countRes = await this.db.query<{ cnt: string }>(
      `SELECT count(*)::text AS cnt FROM family_members WHERE family_id = $1 AND membership_status = 'active'`,
      [family.id],
    );
    if (Number(countRes.rows[0].cnt) >= family.seat_limit) {
      throw new ConflictException({
        code: 'SEAT_LIMIT_REACHED',
        message: 'This family circle has reached its member limit.',
      });
    }

    const { rows } = await this.db.query(
      `INSERT INTO family_members (family_id, user_id, role, membership_status, added_by_type, added_by_id)
       VALUES ($1, $2, 'adult', 'pending_approval', 'self_invite', $2)
       RETURNING id, family_id, membership_status`,
      [family.id, userId],
    );
    return rows[0];
  }

  @Post(':id/members/:memberId/approve')
  async approveMember(
    @Req() req: AuthenticatedRequest,
    @Param('id') familyId: string,
    @Param('memberId') memberId: string,
  ) {
    const ownerRes = await this.db.query(
      `SELECT 1 FROM family_members WHERE family_id = $1 AND user_id = $2 AND role = 'owner' AND membership_status = 'active'`,
      [familyId, req.consumer!.sub],
    );
    if (!ownerRes.rows[0]) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Only family owner can approve join requests.' });
    }
    const { rows } = await this.db.query(
      `UPDATE family_members
       SET membership_status = 'active', joined_at = now()
       WHERE id = $1 AND family_id = $2 AND membership_status = 'pending_approval'
       RETURNING id, user_id, role, membership_status`,
      [memberId, familyId],
    );
    return rows[0] ?? null;
  }

  @Post(':id/leave')
  async leave(@Req() req: AuthenticatedRequest, @Param('id') familyId: string) {
    const userId = req.consumer!.sub;
    const ownerCheck = await this.db.query<{ role: string }>(
      `SELECT role FROM family_members WHERE family_id = $1 AND user_id = $2 AND membership_status = 'active'`,
      [familyId, userId],
    );
    if (ownerCheck.rows[0]?.role === 'owner') {
      const others = await this.db.query<{ cnt: string }>(
        `SELECT count(*)::text AS cnt FROM family_members WHERE family_id = $1 AND user_id <> $2 AND membership_status = 'active'`,
        [familyId, userId],
      );
      if (Number(others.rows[0].cnt) > 0) {
        throw new ConflictException({
          code: 'OWNER_TRANSFER_REQUIRED',
          message: 'Transfer ownership before leaving a circle with other members.',
        });
      }
    }
    await this.db.query(
      `UPDATE family_members SET membership_status = 'left', removed_at = now(), removal_reason = 'self_leave'
       WHERE family_id = $1 AND user_id = $2 AND membership_status IN ('active', 'pending_approval')`,
      [familyId, userId],
    );
    return { left: true };
  }

  @Post(':id/transfer-owner')
  async transferOwner(
    @Req() req: AuthenticatedRequest,
    @Param('id') familyId: string,
    @Body() dto: TransferOwnerDto,
  ) {
    const userId = req.consumer!.sub;
    return this.db.withTransaction(async (client) => {
      const curOwner = await client.query(
        `SELECT 1 FROM family_members WHERE family_id = $1 AND user_id = $2 AND role = 'owner' AND membership_status = 'active'`,
        [familyId, userId],
      );
      if (!curOwner.rows[0]) {
        throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Only the current owner can transfer ownership.' });
      }
      const nextOwner = await client.query(
        `SELECT 1 FROM family_members WHERE family_id = $1 AND user_id = $2 AND membership_status = 'active'`,
        [familyId, dto.newOwnerUserId],
      );
      if (!nextOwner.rows[0]) {
        throw new BadRequestException({ code: 'TARGET_NOT_MEMBER', message: 'Target user must be an active member.' });
      }
      await client.query(`UPDATE family_members SET role = 'adult' WHERE family_id = $1 AND user_id = $2`, [familyId, userId]);
      await client.query(`UPDATE family_members SET role = 'owner' WHERE family_id = $1 AND user_id = $2`, [familyId, dto.newOwnerUserId]);
      return { familyId, previousOwner: userId, newOwner: dto.newOwnerUserId };
    });
  }

  @Delete(':id/members/:userId')
  async removeMember(
    @Req() req: AuthenticatedRequest,
    @Param('id') familyId: string,
    @Param('userId') targetUserId: string,
  ) {
    const ownerRes = await this.db.query(
      `SELECT 1 FROM family_members WHERE family_id = $1 AND user_id = $2 AND role = 'owner' AND membership_status = 'active'`,
      [familyId, req.consumer!.sub],
    );
    if (!ownerRes.rows[0]) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Only family owner can remove members.' });
    }
    if (targetUserId === req.consumer!.sub) {
      throw new BadRequestException({ code: 'USE_LEAVE', message: 'Use /leave to leave the circle yourself.' });
    }
    await this.db.query(
      `UPDATE family_members SET membership_status = 'removed', removed_at = now(), removal_reason = 'removed_by_owner'
       WHERE family_id = $1 AND user_id = $2 AND membership_status IN ('active', 'pending_approval')`,
      [familyId, targetUserId],
    );
    return { removed: true };
  }

  @Post(':id/guest-pass')
  async createGuestPass(
    @Req() req: AuthenticatedRequest,
    @Param('id') familyId: string,
    @Body() dto: { guestUserId: string },
  ) {
    const ownerRes = await this.db.query(
      `SELECT 1 FROM family_members WHERE family_id = $1 AND user_id = $2 AND role = 'owner' AND membership_status = 'active'`,
      [familyId, req.consumer!.sub],
    );
    if (!ownerRes.rows[0]) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Only family owner can issue a 24h Guest Pass.' });
    }
    const { rows } = await this.db.query(
      `INSERT INTO family_members (family_id, user_id, role, membership_status, added_by_type, added_by_id, guest_expires_at, joined_at)
       VALUES ($1, $2, 'guest', 'active', 'owner', $3, now() + interval '24 hours', now())
       RETURNING id, family_id, user_id, role, guest_expires_at`,
      [familyId, dto.guestUserId, req.consumer!.sub],
    );
    return rows[0];
  }

  /** Live family roster with latest cached pins & battery for Home Map */
  @Get(':id/members')
  async listMembers(@Req() req: AuthenticatedRequest, @Param('id') familyId: string) {
    const callerCheck = await this.db.query(
      `SELECT 1 FROM family_members WHERE family_id = $1 AND user_id = $2 AND membership_status = 'active'`,
      [familyId, req.consumer!.sub],
    );
    if (!callerCheck.rows[0]) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Not a member of this family.' });
    }
    const { rows } = await this.db.query(
      `SELECT fm.id AS membership_id, u.id AS user_id, u.name, fm.role, fm.membership_status,
              u.sharing_status, u.paused_until, u.pause_reason, u.pause_note,
              u.battery_pct, u.last_location_at,
              CASE WHEN u.sharing_status = 'paused' THEN NULL ELSE ST_Y(u.last_location::geometry) END AS lat,
              CASE WHEN u.sharing_status = 'paused' THEN NULL ELSE ST_X(u.last_location::geometry) END AS lng
       FROM family_members fm
       JOIN users u ON u.id = fm.user_id
       WHERE fm.family_id = $1 AND fm.membership_status IN ('active', 'pending_approval')
       ORDER BY (fm.role = 'owner') DESC, fm.created_at ASC`,
      [familyId],
    );
    return rows;
  }
}
