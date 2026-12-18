import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { env } from '../../config/env';
import { RedisService } from '../../infra/redis.service';

export const PERMISSIONS_KEY = 'required_permissions';
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

export interface ConsumerJwtPayload {
  sub: string;
  aud: 'homepulse-app';
  iat?: number;
}

export interface AdminJwtPayload {
  sub: string;
  email: string;
  roles: string[];
  permissions: string[];
  aud: 'homepulse-admin';
  iat?: number;
}

export interface AuthenticatedRequest extends Request {
  consumer?: ConsumerJwtPayload;
  admin?: AdminJwtPayload;
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

@Injectable()
export class ConsumerJwtGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly redis: RedisService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearer(req);
    if (!token) throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Missing bearer token' });
    try {
      const payload = await this.jwt.verifyAsync<ConsumerJwtPayload>(token, {
        secret: env.consumerJwtSecret,
        audience: 'homepulse-app',
      });
      if (await this.redis.isConsumerRevoked(payload.sub, payload.iat)) {
        throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Session revoked' });
      }
      req.consumer = payload;
      return true;
    } catch {
      throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Invalid or expired token' });
    }
  }
}

@Injectable()
export class AdminJwtGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly redis: RedisService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const cookieToken = (req as Request & { cookies?: Record<string, string> }).cookies?.hp_admin_token;
    const token = extractBearer(req) ?? cookieToken ?? null;
    if (!token) throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Admin authentication required' });
    try {
      const payload = await this.jwt.verifyAsync<AdminJwtPayload>(token, {
        secret: env.adminJwtSecret,
        audience: 'homepulse-admin',
      });
      if (await this.redis.isAdminRevoked(payload.sub, payload.iat)) {
        throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Admin session revoked' });
      }
      req.admin = payload;
      return true;
    } catch {
      throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Invalid or expired admin token' });
    }
  }
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    // Hard privacy guardrail: live GPS viewing is permanently denied to all admins
    if (required.includes('location:live_gps_view')) {
      throw new ForbiddenException({
        code: 'FORBIDDEN_NO_LIVE_GPS',
        message: 'Live GPS tracking is strictly forbidden for all internal admin roles.',
      });
    }

    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const admin = req.admin;
    if (!admin) {
      throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Admin context missing' });
    }

    const hasAll = required.every((perm) => admin.permissions.includes(perm));
    if (!hasAll) {
      throw new ForbiddenException({
        code: 'FORBIDDEN_PERMISSION',
        message: `Missing required permission(s): ${required.join(', ')}`,
      });
    }
    return true;
  }
}
