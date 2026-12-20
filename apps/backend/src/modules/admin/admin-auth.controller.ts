import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Logger,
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
import { EmailService } from '../../providers/email/email.service';
import { AdminJwtGuard, AuthenticatedRequest } from '../../common/guards/auth.guards';
import {
  decryptSecret,
  generateResetToken,
  hashPassword,
  hashResetToken,
  verifyPassword,
} from '../../common/utils/crypto';
import { verifyTotpCode } from '../../common/utils/totp';

const RESET_TOKEN_TTL_MINUTES = 30;
const RESET_RATE_LIMIT_MAX = 3;
const RESET_RATE_LIMIT_WINDOW_SEC = 15 * 60;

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

class AdminForgotPasswordDto {
  @IsEmail()
  email!: string;
}

class AdminResetPasswordDto {
  @IsString()
  @MinLength(20)
  token!: string;

  @IsString()
  @MinLength(12)
  newPassword!: string;
}

@ApiTags('Admin Auth')
@Controller('v1/admin/auth')
export class AdminAuthController {
  private readonly logger = new Logger(AdminAuthController.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly jwt: JwtService,
    private readonly redis: RedisService,
    private readonly audit: AuditService,
    private readonly email: EmailService,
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

  @Post('forgot-password')
  async forgotPassword(
    @Body() dto: AdminForgotPasswordDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const email = dto.email.trim().toLowerCase();
    const genericResponse = {
      message: 'If an active admin account exists for that email, a password reset link has been sent.',
    };

    // Soft per-email rate limit in Redis (prevents abuse / spam)
    const rlKey = `reset_pw_rl:admin:${email}`;
    const currentCount = Number((await this.redis.get(rlKey)) ?? '0');
    if (currentCount >= RESET_RATE_LIMIT_MAX) {
      return genericResponse;
    }
    await this.redis.set(rlKey, String(currentCount + 1), RESET_RATE_LIMIT_WINDOW_SEC);

    const userRes = await this.db.query<{
      id: string;
      email: string;
      full_name: string;
      status: string;
    }>(
      `SELECT id, email, full_name, status FROM admin_users WHERE email = $1`,
      [email],
    );
    const admin = userRes.rows[0];
    if (!admin || admin.status !== 'active') {
      return genericResponse;
    }

    const { rawToken, tokenHash } = generateResetToken();
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000);

    await this.db.withTransaction(async (client) => {
      // Invalidate any previous unused reset links for this admin
      await client.query(
        `UPDATE admin_password_reset_tokens
         SET used_at = now()
         WHERE admin_user_id = $1 AND used_at IS NULL`,
        [admin.id],
      );
      await client.query(
        `INSERT INTO admin_password_reset_tokens (admin_user_id, token_hash, expires_at, request_ip)
         VALUES ($1, $2, $3, $4::inet)`,
        [admin.id, tokenHash, expiresAt, req.ip ?? null],
      );
      await this.audit.log(
        {
          actorAdminId: admin.id,
          actorRoleKeys: [],
          action: 'admin.password_reset_requested',
          targetType: 'admin_user',
          targetId: admin.id,
          ipAddress: req.ip ?? null,
          userAgent: req.headers['user-agent'] ?? null,
        },
        client,
      );
    });

    const resetUrl = `${env.adminWebBaseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
    try {
      await this.email.sendAdminPasswordResetEmail({
        to: admin.email,
        fullName: admin.full_name,
        resetUrl,
        expiresMinutes: RESET_TOKEN_TTL_MINUTES,
      });
    } catch (err) {
      this.logger.error(`Failed to send password reset email: ${(err as Error).message}`);
    }

    return genericResponse;
  }

  @Post('reset-password')
  async resetPassword(
    @Body() dto: AdminResetPasswordDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tokenHash = hashResetToken(dto.token.trim());

    const admin = await this.db.withTransaction(async (client) => {
      const tokenRes = await client.query<{
        id: string;
        admin_user_id: string;
        email: string;
        full_name: string;
        status: string;
      }>(
        `SELECT t.id, t.admin_user_id, a.email, a.full_name, a.status
         FROM admin_password_reset_tokens t
         JOIN admin_users a ON a.id = t.admin_user_id
         WHERE t.token_hash = $1
           AND t.used_at IS NULL
           AND t.expires_at > now()
         FOR UPDATE OF t`,
        [tokenHash],
      );

      const row = tokenRes.rows[0];
      if (!row || row.status !== 'active') {
        throw new BadRequestException({
          code: 'INVALID_OR_EXPIRED_TOKEN',
          message: 'Reset link is invalid or has expired. Please request a new one.',
        });
      }

      await client.query(
        `UPDATE admin_users SET password_hash = $2, updated_at = now() WHERE id = $1`,
        [row.admin_user_id, hashPassword(dto.newPassword)],
      );

      // Mark this and any other pending reset tokens for this admin as used
      await client.query(
        `UPDATE admin_password_reset_tokens
         SET used_at = now()
         WHERE admin_user_id = $1 AND used_at IS NULL`,
        [row.admin_user_id],
      );

      await this.audit.log(
        {
          actorAdminId: row.admin_user_id,
          actorRoleKeys: [],
          action: 'admin.password_reset_completed',
          targetType: 'admin_user',
          targetId: row.admin_user_id,
          ipAddress: req.ip ?? null,
          userAgent: req.headers['user-agent'] ?? null,
        },
        client,
      );

      return row;
    });

    await this.redis.revokeAdminSessions(admin.admin_user_id);

    try {
      await this.email.sendAdminPasswordChangedEmail({
        to: admin.email,
        fullName: admin.full_name,
      });
    } catch (err) {
      this.logger.warn(`Password changed email failed: ${(err as Error).message}`);
    }

    return {
      reset: true,
      message: 'Password updated successfully. Please sign in with your new password.',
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
