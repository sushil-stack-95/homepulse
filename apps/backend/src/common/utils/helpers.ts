import * as crypto from 'crypto';

export function maskPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  if (phone.length <= 6) return '******';
  return `${phone.slice(0, 4)}****${phone.slice(-2)}`;
}

export function maskEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  const visible = local.length <= 2 ? local[0] ?? '*' : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

/** High-entropy 8-char alphanumeric invite code (ambiguous chars 0/O/1/I excluded). */
const INVITE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateInviteCode(length = 8): string {
  const bytes = crypto.randomBytes(length);
  let raw = '';
  for (let i = 0; i < length; i++) {
    raw += INVITE_CHARS[bytes[i] % INVITE_CHARS.length];
  }
  return `HMP-${raw}`;
}

export interface DeviceReadinessInput {
  platform: 'android' | 'ios';
  locationPermStatus: string;
  pushPermStatus: string;
  batteryOptExempt: boolean;
  exactAlarmPermStatus: string;
  lastActiveAt: Date | string;
}

export function computeSafetyReadiness(device: DeviceReadinessInput | null) {
  if (!device) {
    return { score: 0, maxScore: 5, status: 'missing_device', missingItems: ['no_active_device'] };
  }
  const missingItems: string[] = [];
  let score = 0;

  if (device.locationPermStatus === 'always') score++;
  else missingItems.push('location_always');

  if (device.pushPermStatus === 'granted') score++;
  else missingItems.push('notifications');

  if (device.platform === 'ios' || device.batteryOptExempt) score++;
  else missingItems.push('battery_optimization');

  if (
    device.platform === 'ios' ||
    device.exactAlarmPermStatus === 'granted' ||
    device.exactAlarmPermStatus === 'not_applicable'
  ) {
    score++;
  } else {
    missingItems.push('exact_alarm');
  }

  const lastMs = new Date(device.lastActiveAt).getTime();
  if (!Number.isNaN(lastMs) && Date.now() - lastMs <= 24 * 60 * 60 * 1000) score++;
  else missingItems.push('stale_heartbeat');

  return {
    score,
    maxScore: 5,
    status: score === 5 ? 'ready' : score >= 3 ? 'needs_attention' : 'at_risk',
    missingItems,
  };
}

export const TIER_DEFAULT_SEAT_LIMIT: Record<'free' | 'plus' | 'pro', number> = {
  free: 3,
  plus: 5,
  pro: 8,
};

export const TIER_CLOUD_SMS_QUOTA: Record<'free' | 'plus' | 'pro', number> = {
  free: 0,
  plus: 10,
  pro: 50,
};

export const TIER_MAX_SAFE_ZONES: Record<'free' | 'plus' | 'pro', number> = {
  free: 1,
  plus: 5,
  pro: 999,
};
