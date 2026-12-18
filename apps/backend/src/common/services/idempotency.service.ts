import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../infra/database.service';

@Injectable()
export class IdempotencyService {
  constructor(private readonly db: DatabaseService) {}

  async find(key: string | undefined): Promise<{ responseCode: number; responseBody: unknown } | null> {
    if (!key) return null;
    const { rows } = await this.db.query<{ response_code: number; response_body: unknown }>(
      `SELECT response_code, response_body FROM idempotency_keys
       WHERE key = $1 AND expires_at > now()`,
      [key],
    );
    if (!rows[0]) return null;
    return { responseCode: rows[0].response_code, responseBody: rows[0].response_body };
  }

  async save(
    key: string | undefined,
    actorId: string | null,
    endpoint: string,
    responseCode: number,
    responseBody: unknown,
    ttlHours = 24,
  ): Promise<void> {
    if (!key) return;
    await this.db.query(
      `INSERT INTO idempotency_keys (key, actor_id, endpoint, response_code, response_body, expires_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, now() + ($6 || ' hours')::interval)
       ON CONFLICT (key) DO NOTHING`,
      [key, actorId, endpoint, responseCode, JSON.stringify(responseBody ?? {}), ttlHours],
    );
  }
}
