import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtService } from '@nestjs/jwt';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';
import { Response } from 'express';
import { env } from '../../config/env';
import { DatabaseService } from '../../infra/database.service';
import { RedisService } from '../../infra/redis.service';
import { AuditService } from '../audit/audit.service';
import { AdminJwtGuard, AuthenticatedRequest } from '../../common/guards/auth.guards';
import { decryptSecret, verifyPassword } from '../../common/utils/crypto';
import { verifyTotpCode } from '../../common/utils/totp';

class AdminLoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsOptional()
  @IsString()
  totpCode?: string;
}

@ApiTags('Admin Auth')
@Controller('v1/admin/auth')
export class AdminAuthController {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwt: JwtService,
    private readonly redis: RedisService,
    private readonly audit: AuditService,
  ) {}

  @Post('login')
  async login(
    @Body() dto: AdminLoginDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userRes = await this.db.query<{
      id: string;
      email: string;
      full_name: string;
      password_hash: string;
      mfa_secret_enc: string | null;
      mfa_enabled: boolean;
      status: string;
    }>(
      `SELECT id, email, full_name, password_hash, mfa_secret_enc, mfa_enabled, status
       FROM admin_users WHERE email = $1`,
      [dto.email.toLowerCase()],
    );
    const admin = userRes.rows[0];
    if (!admin || admin.status !== 'active' || !verifyPassword(dto.password, admin.password_hash)) {
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
    }

    // Require valid TOTP MFA whenever enabled
    if (admin.mfa_enabled && admin.mfa_secret_enc) {
      if (!dto.totpCode) {
        throw new UnauthorizedException({ code: 'MFA_REQUIRED', message: '6-digit TOTP MFA code required.' });
      }
      const secret = decryptSecret(admin.mfa_secret_enc);
      if (!verifyTotpCode(secret, dto.totpCode)) {
        throw new UnauthorizedException({ code: 'INVALID_MFA', message: 'Invalid or expired TOTP code.' });
      }
    }

    const rbacRes = await this.db.query<{ role_key: string; perm_key: string }>(
      `SELECT r.key AS role_key, p.key AS perm_key
       FROM admin_user_roles aur
       JOIN roles r ON r.id = aur.role_id
       LEFT JOIN role_permissions rp ON rp.role_id = r.id
       LEFT JOIN permissions p ON p.id = rp.permission_id
       WHERE aur.admin_user_id = $1`,
      [admin.id],
    );

    const roles = Array.from(new Set(rbacRes.rows.map((r) => r.role_key)));
    // Hard privacy safety net: strip location:live_gps_view even if accidentally inserted
    const permissions = Array.from(
      new Set(rbacRes.rows.map((r) => r.perm_key).filter((p) => p && p !== 'location:live_gps_view')),
    );

    const accessToken = await this.jwt.signAsync(
      {
        sub: admin.id,
        email: admin.email,
        roles,
        permissions,
        aud: 'homepulse-admin',
      },
      { secret: env.adminJwtSecret, expiresIn: env.adminJwtExpiresIn },
    );

    await this.db.query(`UPDATE admin_users SET last_login_at = now() WHERE id = $1`, [admin.id]);
    await this.audit.log({
      actorAdminId: admin.id,
      actorRoleKeys: roles,
      action: 'admin.login',
      targetType: 'admin_user',
      targetId: admin.id,
      ipAddress: req.ip ?? null,
      userAgent: req.headers['user-agent'] ?? null,
    });

    res.cookie('hp_admin_token', accessToken, {
      httpOnly: true,
      secure: env.isProd,
      sameSite: 'strict',
      maxAge: 15 * 60 * 1000,
    });

    return {
      accessToken,
      admin: { id: admin.id, email: admin.email, fullName: admin.full_name, roles, permissions },
    };
  }

  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard)
  @Get('me')
  async me(@Req() req: AuthenticatedRequest) {
    return req.admin;
  }

  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard)
  @Post('logout')
  async logout(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    if (req.admin) {
      await this.redis.revokeAdminSessions(req.admin.sub);
    }
    res.clearCookie('hp_admin_token');
    return { loggedOut: true };
  }
}
