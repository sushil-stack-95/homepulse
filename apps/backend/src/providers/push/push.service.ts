import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { App, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getMessaging, Messaging } from 'firebase-admin/messaging';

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

export interface PushSendResult {
  sentCount: number;
  failedCount: number;
  invalidTokens: string[];
  driver: 'fcm_live' | 'fcm_dry_run' | 'none';
}

@Injectable()
export class PushService implements OnModuleInit {
  private readonly logger = new Logger(PushService.name);
  private firebaseApp: App | null = null;
  private messaging: Messaging | null = null;

  onModuleInit(): void {
    const keyPath = process.env.FCM_SERVICE_ACCOUNT_JSON_PATH?.trim();
    const rawJson = process.env.FCM_SERVICE_ACCOUNT_JSON?.trim();

    if (!keyPath && !rawJson) {
      this.logger.warn(
        'FCM credentials not configured (set FCM_SERVICE_ACCOUNT_JSON_PATH or FCM_SERVICE_ACCOUNT_JSON). Running in fcm_dry_run mode.',
      );
      return;
    }

    try {
      const existing = getApps();
      if (existing.length > 0) {
        this.firebaseApp = existing[0];
      } else {
        const serviceAccount = rawJson
          ? JSON.parse(rawJson)
          : JSON.parse(fs.readFileSync(path.resolve(keyPath!), 'utf8'));
        this.firebaseApp = initializeApp({
          credential: cert(serviceAccount),
          projectId: process.env.FCM_PROJECT_ID || serviceAccount.project_id,
        });
      }
      this.messaging = getMessaging(this.firebaseApp);
      this.logger.log('Firebase Cloud Messaging (FCM) initialized in LIVE mode.');
    } catch (err) {
      this.logger.error(`Failed to initialize Firebase Admin SDK: ${(err as Error).message}`);
      this.firebaseApp = null;
      this.messaging = null;
    }
  }

  getDriverMode(): 'fcm_live' | 'fcm_dry_run' {
    return this.messaging ? 'fcm_live' : 'fcm_dry_run';
  }

  async sendDataPush(message: PushMessage): Promise<PushSendResult> {
    const validTokens = Array.from(new Set(message.tokens.filter(Boolean)));
    if (validTokens.length === 0) {
      return { sentCount: 0, failedCount: 0, invalidTokens: [], driver: 'none' };
    }

    const envelope: Record<string, string> = {
      type: message.type,
      sent_at: new Date().toISOString(),
      ...message.data,
    };

    if (!this.messaging) {
      this.logger.log(
        `[PUSH:DRY-RUN:${message.priority}] type=${message.type} targets=${validTokens.length} keys=${Object.keys(envelope).join(',')}`,
      );
      return {
        sentCount: validTokens.length,
        failedCount: 0,
        invalidTokens: [],
        driver: 'fcm_dry_run',
      };
    }

    // Real FCM multicast send with platform-aware priority (Android data-only high + iOS APNs headers)
    const response = await this.messaging.sendEachForMulticast({
      tokens: validTokens,
      data: envelope,
      android: {
        priority: message.priority === 'high' ? 'high' : 'normal',
        ttl: message.type === 'SOS_ALERT' ? 300_000 : 3_600_000,
      },
      apns: {
        headers: {
          'apns-priority': message.priority === 'high' ? '10' : '5',
          'apns-push-type': 'background',
        },
        payload: {
          aps: {
            contentAvailable: true,
            ...(message.type === 'SOS_ALERT' || message.type === 'SHARED_ALARM'
              ? { interruptionLevel: 'time-sensitive' }
              : {}),
          },
        },
      },
    });

    const invalidTokens: string[] = [];
    response.responses.forEach((res, idx) => {
      const code = res.error?.code;
      if (
        code === 'messaging/registration-token-not-registered' ||
        code === 'messaging/invalid-registration-token'
      ) {
        invalidTokens.push(validTokens[idx]);
      }
    });

    return {
      sentCount: response.successCount,
      failedCount: response.failureCount,
      invalidTokens,
      driver: 'fcm_live',
    };
  }
}
