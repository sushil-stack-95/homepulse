import * as dotenv from 'dotenv';
import * as path from 'path';

// Load root .env if present, then local apps/backend/.env
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();

function reqEnv(key: string, fallback?: string): string {
  const value = process.env[key] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProd: (process.env.NODE_ENV ?? 'development') === 'production',
  port: Number(process.env.BACKEND_PORT ?? 4000),
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:3000,http://localhost:3001')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  databaseUrl: reqEnv(
    'DATABASE_URL',
    'postgresql://homepulse:change_me_local_dev_pw@localhost:5432/homepulse',
  ),
  redisUrl: reqEnv('REDIS_URL', 'redis://localhost:6379'),
  consumerJwtSecret: reqEnv(
    'CONSUMER_JWT_SECRET',
    'dev-only-consumer-secret-change-in-production-min-32-chars',
  ),
  consumerJwtExpiresIn: process.env.CONSUMER_JWT_EXPIRES_IN ?? '1h',
  adminJwtSecret: reqEnv(
    'ADMIN_JWT_SECRET',
    'dev-only-admin-secret-completely-different-min-32-chars',
  ),
  adminJwtExpiresIn: process.env.ADMIN_JWT_EXPIRES_IN ?? '15m',
  encryptionKeyHex: reqEnv(
    'ENCRYPTION_KEY_HEX',
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  ),
  msg91AuthKey: process.env.MSG91_AUTH_KEY ?? '',
  msg91SenderId: process.env.MSG91_SENDER_ID ?? 'HMPLSE',
  msg91SosTemplateId: process.env.MSG91_SOS_TEMPLATE_ID ?? '',
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID ?? '',
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN ?? '',
  twilioFromNumber: process.env.TWILIO_FROM_NUMBER ?? '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ?? '',
  resendApiKey: process.env.RESEND_API_KEY ?? '',
  emailFrom: process.env.EMAIL_FROM ?? 'HomePulse <support@sushilkumar.tech>',
  emailSupportAddress: process.env.EMAIL_SUPPORT_ADDRESS ?? 'support@sushilkumar.tech',
  adminWebBaseUrl: (
    process.env.ADMIN_WEB_BASE_URL ??
    (process.env.CORS_ORIGINS?.split(',')[0]?.trim() || 'http://localhost:3000')
  ).replace(/\/+$/, ''),
  thresholds: {
    refundInrMinor: Number(process.env.REFUND_APPROVAL_THRESHOLD_INR ?? 200000),
    refundUsdMinor: Number(process.env.REFUND_APPROVAL_THRESHOLD_USD ?? 2500),
    refundEurMinor: Number(process.env.REFUND_APPROVAL_THRESHOLD_EUR ?? 2500),
    planGrantApprovalDays: Number(process.env.PLAN_GRANT_APPROVAL_DAYS ?? 90),
    smsCreditApprovalCap: Number(process.env.SMS_CREDIT_APPROVAL_CAP ?? 100),
  },
} as const;
