import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { env } from '../config/env';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly client: Redis;

  constructor() {
    this.client = new Redis(env.redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      retryStrategy: (times) => Math.min(times * 500, 3000),
    });
    this.client.on('error', (err) => {
      this.logger.warn(`Redis error (is Redis running?): ${err.message}`);
    });
    this.client.connect().catch(() => {
      this.logger.warn('Redis initial connection deferred — server still boots for dev checks.');
    });
  }

  async get(key: string): Promise<string | null> {
    try {
      return await this.client.get(key);
    } catch {
      return null;
    }
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    try {
      if (ttlSeconds) {
        await this.client.set(key, value, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, value);
      }
    } catch (err) {
      this.logger.warn(`Redis SET failed for ${key}: ${(err as Error).message}`);
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch {
      // ignore in degraded mode
    }
  }

  async revokeConsumerSessions(userId: string, ttlSeconds = 3600): Promise<void> {
    await this.set(`revoked:consumer:${userId}`, String(Date.now()), ttlSeconds);
  }

  async revokeAdminSessions(adminId: string, ttlSeconds = 3600): Promise<void> {
    await this.set(`revoked:admin:${adminId}`, String(Date.now()), ttlSeconds);
  }

  async isConsumerRevoked(userId: string, issuedAtSec?: number): Promise<boolean> {
    const val = await this.get(`revoked:consumer:${userId}`);
    if (!val) return false;
    return !issuedAtSec || Number(val) > issuedAtSec * 1000;
  }

  async isAdminRevoked(adminId: string, issuedAtSec?: number): Promise<boolean> {
    const val = await this.get(`revoked:admin:${adminId}`);
    if (!val) return false;
    return !issuedAtSec || Number(val) > issuedAtSec * 1000;
  }

  async healthCheck(): Promise<boolean> {
    try {
      const pong = await this.client.ping();
      return pong === 'PONG';
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.client.quit();
    } catch {
      this.client.disconnect();
    }
  }
}
