import {
  BadRequestException,
  Body,
  Controller,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtService } from '@nestjs/jwt';
import { IsEmail, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { env } from '../../config/env';
import { DatabaseService } from '../../infra/database.service';
import { RedisService } from '../../infra/redis.service';
import { AuthenticatedRequest, ConsumerJwtGuard } from '../../common/guards/auth.guards';

class ConsumerLoginDto {
  @IsIn(['google', 'apple', 'phone'])
  provider!: 'google' | 'apple' | 'phone';

  @IsString()
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  countryCode?: string;

  @IsOptional()
  @IsString()
  timezone?: string;

  @IsOptional()
  @IsIn(['under_13', '13_17', '18_plus'])
  ageVerifiedBand?: 'under_13' | '13_17' | '18_plus';

  @IsOptional()
  @IsString()
  idToken?: string;
}

@ApiTags('Consumer Auth')
@Controller('v1/auth')
export class AuthController {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwt: JwtService,
    private readonly redis: RedisService,
  ) {}

  @Post('login')
  async login(@Body() dto: ConsumerLoginDto) {
    if (!dto.email && !dto.phone) {
      throw new BadRequestException({ code: 'INVALID_IDENTITY', message: 'Provide email or phone' });
    }
    if (dto.ageVerifiedBand === 'under_13') {
      throw new BadRequestException({
        code: 'AGE_GATE_RESTRICTED',
        message: 'Under-13 self-registration requires verifiable parental consent (Phase 2).',
      });
    }

    // Verify Google OAuth idToken when supplied (mandatory in production)
    let verifiedEmail = dto.email?.toLowerCase() ?? null;
    let verifiedName = dto.name;
    if (dto.provider === 'google' && dto.idToken) {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(dto.idToken)}`,
      );
      if (!verifyRes.ok) {
        throw new UnauthorizedException({
          code: 'INVALID_ID_TOKEN',
          message: 'Google ID token verification failed.',
        });
      }
      const claims = (await verifyRes.json()) as { email?: string; name?: string; email_verified?: string };
      if (!claims.email || claims.email_verified === 'false') {
        throw new UnauthorizedException({
          code: 'EMAIL_NOT_VERIFIED',
          message: 'Google account email must be verified.',
        });
      }
      verifiedEmail = claims.email.toLowerCase();
      if (claims.name) verifiedName = claims.name;
    } else if (env.isProd && !dto.idToken) {
      throw new UnauthorizedException({
        code: 'TOKEN_VERIFICATION_REQUIRED',
        message: 'Verified provider idToken is required in production.',
      });
    }

    const email = verifiedEmail;
    const { rows } = await this.db.query<{
      id: string;
      name: string;
      account_status: string;
      language: string;
      senior_mode: boolean;
    }>(
      `INSERT INTO users (name, email, phone, auth_provider, country_code, timezone, age_verified_band)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (email) DO UPDATE SET updated_at = now()
       RETURNING id, name, account_status, language, senior_mode`,
      [
        verifiedName,
        email,
        dto.phone ?? null,
        dto.provider,
        (dto.countryCode ?? 'IN').toUpperCase().slice(0, 2),
        dto.timezone ?? 'Asia/Kolkata',
        dto.ageVerifiedBand ?? '18_plus',
      ],
    );

    const user = rows[0];
    if (user.account_status !== 'active') {
      throw new UnauthorizedException({
        code: `ACCOUNT_${user.account_status.toUpperCase()}`,
        message: `Account is currently ${user.account_status}. Contact HomePulse Support.`,
      });
    }

    const accessToken = await this.jwt.signAsync(
      { sub: user.id, aud: 'homepulse-app' },
      { secret: env.consumerJwtSecret, expiresIn: env.consumerJwtExpiresIn },
    );
    return {
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        language: user.language,
        seniorMode: user.senior_mode,
      },
    };
  }

  @ApiBearerAuth()
  @UseGuards(ConsumerJwtGuard)
  @Post('logout')
  async logout(@Req() req: AuthenticatedRequest) {
    if (req.consumer) {
      await this.redis.revokeConsumerSessions(req.consumer.sub);
    }
    return { loggedOut: true };
  }
}
