-- =============================================================================
-- HomePulse — DEV-ONLY Realistic Demo Seed Data
-- File: database/seeds/002_dev_demo_data.sql
-- DO NOT run in production! Populates Finance, Families, Users, SMS, SOS & Costs.
-- =============================================================================

BEGIN;

-- Demo Users (India, US, Europe)
INSERT INTO users (id, name, phone, email, auth_provider, country_code, timezone, language, senior_mode, age_verified_band, sharing_status, battery_pct)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'Aarav Sharma',    '+919876500101', 'aarav@demo.homepulse.app',    'google', 'IN', 'Asia/Kolkata',      'hi', false, '18_plus', 'active', 82),
  ('11111111-1111-4111-8111-111111111102', 'Meera Sharma',    '+919876500102', 'meera@demo.homepulse.app',    'google', 'IN', 'Asia/Kolkata',      'hi', true,  '18_plus', 'active', 64),
  ('11111111-1111-4111-8111-111111111103', 'Emily Carter',    '+14155550103',  'emily@demo.homepulse.app',    'apple',  'US', 'America/New_York',  'en', false, '18_plus', 'active', 91),
  ('11111111-1111-4111-8111-111111111104', 'Daniel Carter',   '+14155550104',  'daniel@demo.homepulse.app',   'apple',  'US', 'America/New_York',  'en', false, '18_plus', 'paused', 18),
  ('11111111-1111-4111-8111-111111111105', 'Lukas Weber',     '+491705550105', 'lukas@demo.homepulse.app',    'google', 'DE', 'Europe/Berlin',     'en', false, '18_plus', 'active', 75),
  ('11111111-1111-4111-8111-111111111106', 'Priya Patel',     '+919876500106', 'priya@demo.homepulse.app',    'google', 'IN', 'Asia/Kolkata',      'en', false, '18_plus', 'active', 47)
ON CONFLICT (id) DO NOTHING;

-- Demo Devices (for Safety Readiness Score display)
INSERT INTO user_devices (user_id, device_id, platform, os_version, app_version, manufacturer, battery_opt_exempt, location_perm_status, push_perm_status, exact_alarm_perm_status)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'dev-aarav-01',  'android', '14', '0.1.0', 'Samsung', true,  'always',      'granted', 'granted'),
  ('11111111-1111-4111-8111-111111111102', 'dev-meera-01',  'android', '13', '0.1.0', 'Xiaomi',  false, 'when_in_use', 'granted', 'denied'),
  ('11111111-1111-4111-8111-111111111103', 'dev-emily-01',  'ios',     '18', '0.1.0', 'Apple',   true,  'always',      'granted', 'not_applicable')
ON CONFLICT (user_id, device_id) DO NOTHING;

-- Demo Families
INSERT INTO families (id, name, region, status, plan_tier, plan_source, seat_limit, invite_code, invite_expires_at, sms_bonus_credits)
VALUES
  ('22222222-2222-4222-8222-222222222201', 'Sharma Family (IN)', 'IN', 'active', 'pro',  'google_play', 8, 'HMP-INSHARMA', now() + interval '24 hours', 0),
  ('22222222-2222-4222-8222-222222222202', 'Carter Family (US)', 'US', 'active', 'pro',  'apple_iap',   8, 'HMP-USCARTER', now() + interval '24 hours', 0),
  ('22222222-2222-4222-8222-222222222203', 'Weber Circle (EU)',  'EU', 'active', 'plus', 'google_play', 5, 'HMP-EUWEBER1', now() + interval '24 hours', 0),
  ('22222222-2222-4222-8222-222222222204', 'Patel Care (Pilot)', 'IN', 'active', 'plus', 'admin_grant', 5, 'HMP-INPATEL1', now() + interval '24 hours', 25)
ON CONFLICT (id) DO NOTHING;

INSERT INTO family_members (family_id, user_id, role, membership_status, added_by_type, joined_at)
VALUES
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'owner',  'active', 'owner', now()),
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111102', 'senior', 'active', 'self_invite', now()),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111103', 'owner',  'active', 'owner', now()),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111104', 'adult',  'active', 'self_invite', now()),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111105', 'owner',  'active', 'owner', now()),
  ('22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111106', 'owner',  'active', 'owner', now())
ON CONFLICT DO NOTHING;

-- Demo Subscriptions (3 paid + 1 grace for at-risk metric)
INSERT INTO subscriptions (id, family_id, provider, provider_sub_id, plan_tier, billing_cycle, status, is_complimentary, current_period_start, current_period_end)
VALUES
  ('33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222201', 'google_play', 'gp_demo_in_01', 'pro',  'monthly', 'active', false, date_trunc('month', now()), now() + interval '25 days'),
  ('33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222202', 'apple_iap',   'ap_demo_us_01', 'pro',  'monthly', 'active', false, date_trunc('month', now()), now() + interval '25 days'),
  ('33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222203', 'google_play', 'gp_demo_eu_01', 'plus', 'monthly', 'grace',  false, date_trunc('month', now()), now() + interval '5 days')
ON CONFLICT (id) DO NOTHING;

-- Demo Financial Transactions (IN, US, DE + Care Pass + Refund)
INSERT INTO financial_transactions
  (family_id, subscription_id, provider, provider_tx_id, tx_type, plan_tier, country_code, currency,
   gross_minor_units, tax_minor_units, tax_type, store_fee_minor_units, net_minor_units,
   fx_rate_to_inr, fx_rate_to_usd, reconciliation_status, status, occurred_at)
VALUES
  ('22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333301', 'google_play', 'GPA.DEMO-IN-001', 'subscription', 'pro',  'IN', 'INR', 9900, 1510, 'GST_IN',       1259, 7131, 1.000000, 0.011765, 'matched',        'succeeded', now() - interval '6 days'),
  ('22222222-2222-4222-8222-222222222202', '33333333-3333-4333-8333-333333333302', 'apple_iap',   'APL.DEMO-US-001', 'renewal',      'pro',  'US', 'USD', 499,  0,    'SALES_TAX_US', 75,   424,  85.000000, 1.000000, 'pending_payout', 'succeeded', now() - interval '4 days'),
  ('22222222-2222-4222-8222-222222222203', '33333333-3333-4333-8333-333333333303', 'google_play', 'GPA.DEMO-EU-001', 'subscription', 'plus', 'DE', 'EUR', 249,  40,   'VAT_EU',       31,   178,  92.000000, 1.082353, 'pending_payout', 'succeeded', now() - interval '2 days'),
  ('22222222-2222-4222-8222-222222222201', NULL,                                   'razorpay',    'pay_DEMO_CP001',  'care_pass',    NULL,   'IN', 'INR', 2900, 442,  'GST_IN',       58,   2400, 1.000000, 0.011765, 'matched',        'succeeded', now() - interval '1 day')
ON CONFLICT (provider_tx_id) DO NOTHING;

-- Demo Payout Batch (Razorpay settled cleanly)
INSERT INTO payout_batches (provider, period_start, period_end, expected_net_minor, settled_net_minor, currency, variance_minor, bank_ref, status, settled_at)
VALUES ('razorpay', date_trunc('month', now())::date, now()::date, 2400, 2400, 'INR', 0, 'UTR-DEMO-98412', 'settled', now())
ON CONFLICT DO NOTHING;

-- Demo Infra OpEx Costs (this month)
INSERT INTO infra_cost_entries (billing_month, category, vendor, region, amount_minor_units, currency, fx_rate_to_inr, notes)
VALUES
  (date_trunc('month', now())::date, 'db_redis',   'Managed Postgres/Redis', 'IN', 650000, 'INR', 1.000000, 'Demo prod cluster budget'),
  (date_trunc('month', now())::date, 'monitoring', 'Sentry + Uptime',        'US', 1500,   'USD', 85.000000, 'Demo monitoring'),
  (date_trunc('month', now())::date, 'maps',       'Google Maps Geocoding',  'IN', 100000, 'INR', 1.000000, 'Cached reverse geocode')
ON CONFLICT DO NOTHING;

-- Demo SOS Incidents (metadata visible in /safety-meta, NO GPS exposed to admin!)
INSERT INTO sos_incidents (id, family_id, triggered_by, status, push_sent_count, cloud_sms_sent_count, call_alert_count, sms_cost_minor_units, currency, resolved_at)
VALUES
  ('44444444-4444-4444-8444-444444444401', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111102', 'resolved', 1, 2, 0, 50, 'INR', now() - interval '12 hours'),
  ('44444444-4444-4444-8444-444444444402', '22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111104', 'resolved', 1, 1, 1, 8,  'USD', now() - interval '2 hours')
ON CONFLICT (id) DO NOTHING;

-- Demo SMS Usage Ledger
INSERT INTO sms_usage_ledger (family_id, sos_incident_id, channel, provider, region, units_used, cost_minor_units, currency, bucket, delivery_status, provider_msg_id)
VALUES
  ('22222222-2222-4222-8222-222222222201', '44444444-4444-4444-8444-444444444401', 'sms',        'msg91',  'IN', 2, 50, 'INR', 'plan_quota', 'sent', 'demo_msg91_01'),
  ('22222222-2222-4222-8222-222222222202', '44444444-4444-4444-8444-444444444402', 'sms',        'twilio', 'US', 1, 2,  'USD', 'plan_quota', 'sent', 'demo_twilio_01'),
  ('22222222-2222-4222-8222-222222222202', '44444444-4444-4444-8444-444444444402', 'voice_call', 'twilio', 'US', 1, 6,  'USD', 'plan_quota', 'sent', 'demo_twilio_call_01')
ON CONFLICT DO NOTHING;

COMMIT;
