import { Injectable, Logger } from '@nestjs/common';

export type PushPayloadType =
  | 'LOCATION_PING'
  | 'SHARED_ALARM'
  | 'SOS_ALERT'
  | 'SOS_RESOLVED'
  | 'FORCE_LOGOUT_WIPE'
  | 'PLAN_UPDATED';

export interface PushMessage {
  tokens: string[];
  type: PushPayloadType;
  priority: 'high' | 'normal';
  data: Record<string, string>;
}

@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  async sendDataPush(message: PushMessage): Promise<{ sentCount: number; driver: string }> {
    const validTokens = message.tokens.filter(Boolean);
    if (validTokens.length === 0) return { sentCount: 0, driver: 'none' };

    const envelope = {
      type: message.type,
      sent_at: new Date().toISOString(),
      ...message.data,
    };

    // FCM Admin SDK integration hook — plug service account JSON in prod
    this.logger.log(
      `[PUSH:${message.priority}] type=${message.type} targets=${validTokens.length} keys=${Object.keys(envelope).join(',')}`,
    );
    return { sentCount: validTokens.length, driver: 'fcm_dry_run' };
  }
}
