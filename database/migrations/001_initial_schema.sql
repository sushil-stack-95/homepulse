-- =============================================================================
-- HomePulse — Initial Database Migration (PostgreSQL 16 + PostGIS)
-- File: database/migrations/001_initial_schema.sql
-- Sources:
--   - HomePulse_PRD_v2.md
--   - HomePulse_Admin_RBAC_Finance_Spec.md
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Extensions & Utility Functions
-- -----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Prevent UPDATE/DELETE on append-only audit logs even if app role has privileges
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'admin_audit_logs is append-only; % is not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;

-- -----------------------------------------------------------------------------
-- 2. Consumer Identity, Devices & Families
-- -----------------------------------------------------------------------------
CREATE TABLE users (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                   TEXT NOT NULL,
  phone                  TEXT UNIQUE,                        -- E.164 format, nullable for email/Apple-only
  email                  TEXT UNIQUE,
  auth_provider          TEXT NOT NULL CHECK (auth_provider IN ('google', 'apple', 'phone')),
  account_status         TEXT NOT NULL DEFAULT 'active'
                         CHECK (account_status IN ('active', 'deactivated', 'suspended', 'pending_deletion', 'deleted')),
  country_code           CHAR(2) NOT NULL DEFAULT 'IN',
  timezone               TEXT NOT NULL DEFAULT 'Asia/Kolkata', -- IANA timezone
  language               TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi')),
  senior_mode            BOOLEAN NOT NULL DEFAULT false,
  age_verified_band      TEXT NOT NULL CHECK (age_verified_band IN ('under_13', '13_17', '18_plus')),
  sharing_status         TEXT NOT NULL DEFAULT 'active'
                         CHECK (sharing_status IN ('active', 'paused', 'offline', 'permission_off')),
  paused_until           TIMESTAMPTZ,
  pause_reason           TEXT,
  pause_note             VARCHAR(60),
  allow_loud_alarms      BOOLEAN NOT NULL DEFAULT true,
  health_data_consent_at TIMESTAMPTZ,                        -- GDPR Art. 9 explicit consent
  battery_pct            SMALLINT CHECK (battery_pct BETWEEN 0 AND 100),
  last_location          GEOGRAPHY(Point, 4326),
  last_location_accuracy REAL,
  last_location_at       TIMESTAMPTZ,
  deactivated_at         TIMESTAMPTZ,
  deactivation_reason    TEXT,
  suspended_until        TIMESTAMPTZ,
  deletion_scheduled_at  TIMESTAMPTZ,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_users_status ON users (account_status);
CREATE INDEX idx_users_country ON users (country_code);
CREATE INDEX idx_users_last_location ON users USING GIST (last_location);
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE user_devices (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                 UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id               TEXT NOT NULL,
  platform                TEXT NOT NULL CHECK (platform IN ('android', 'ios')),
  os_version              TEXT,
  app_version             TEXT,
  manufacturer            TEXT,                              -- e.g., Xiaomi, Samsung (OEM checks)
  push_token              TEXT,
  -- Safety Readiness Score flags (visible to support without exposing GPS!)
  battery_opt_exempt      BOOLEAN NOT NULL DEFAULT false,
  location_perm_status    TEXT NOT NULL DEFAULT 'unknown'
                          CHECK (location_perm_status IN ('always', 'when_in_use', 'denied', 'unknown')),
  push_perm_status        TEXT NOT NULL DEFAULT 'unknown'
                          CHECK (push_perm_status IN ('granted', 'denied', 'unknown')),
  exact_alarm_perm_status TEXT NOT NULL DEFAULT 'unknown'
                          CHECK (exact_alarm_perm_status IN ('granted', 'denied', 'not_applicable', 'unknown')),
  last_active_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at              TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, device_id)
);

CREATE INDEX idx_user_devices_user ON user_devices (user_id) WHERE revoked_at IS NULL;

CREATE TABLE families (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  region          TEXT NOT NULL CHECK (region IN ('IN', 'US', 'EU', 'UK')),
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'frozen', 'dissolved')),
  plan_tier       TEXT NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'plus', 'pro')),
  plan_source     TEXT NOT NULL DEFAULT 'free'
                  CHECK (plan_source IN ('free', 'google_play', 'apple_iap', 'razorpay', 'admin_grant', 'trial')),
  plan_expires_at TIMESTAMPTZ,
  seat_limit      SMALLINT NOT NULL DEFAULT 3 CHECK (seat_limit BETWEEN 1 AND 50),
  invite_code     TEXT UNIQUE,                               -- 8+ char alphanumeric
  invite_expires_at TIMESTAMPTZ,
  sms_bonus_credits INT NOT NULL DEFAULT 0 CHECK (sms_bonus_credits >= 0),
  call_bonus_credits INT NOT NULL DEFAULT 0 CHECK (call_bonus_credits >= 0),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_families_plan ON families (plan_tier, plan_source, region);
CREATE INDEX idx_families_status ON families (status);
CREATE TRIGGER trg_families_updated_at
  BEFORE UPDATE ON families FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE family_members (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id          UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  user_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role               TEXT NOT NULL CHECK (role IN ('owner', 'adult', 'senior', 'child', 'guest')),
  membership_status  TEXT NOT NULL DEFAULT 'pending_approval'
                     CHECK (membership_status IN ('pending_approval', 'active', 'removed', 'left', 'expired')),
  added_by_type      TEXT NOT NULL CHECK (added_by_type IN ('self_invite', 'owner', 'admin')),
  added_by_id        UUID,
  muted_loud_alarms  BOOLEAN NOT NULL DEFAULT false,
  guest_expires_at   TIMESTAMPTZ,
  consent_ticket_ref TEXT,                                   -- Required if admin direct-adds member
  joined_at          TIMESTAMPTZ,
  removed_at         TIMESTAMPTZ,
  removal_reason     TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_family_members_active
  ON family_members (family_id, user_id)
  WHERE membership_status IN ('pending_approval', 'active');

CREATE INDEX idx_family_members_user ON family_members (user_id, membership_status);
CREATE INDEX idx_family_members_guest_expiry
  ON family_members (guest_expires_at)
  WHERE role = 'guest' AND membership_status = 'active';

-- -----------------------------------------------------------------------------
-- 3. Safe Zones, Location History (Partitioned) & Transparency Logs
-- -----------------------------------------------------------------------------
CREATE TABLE safe_zones (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id           UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  name                TEXT NOT NULL,
  center              GEOGRAPHY(Point, 4326) NOT NULL,
  radius_meters       INT NOT NULL CHECK (radius_meters BETWEEN 50 AND 5000),
  notify_on_enter     BOOLEAN NOT NULL DEFAULT true,
  notify_on_exit      BOOLEAN NOT NULL DEFAULT true,
  applies_to_user_ids UUID[] NOT NULL DEFAULT '{}',
  is_active           BOOLEAN NOT NULL DEFAULT true,
  created_by          UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_safe_zones_family ON safe_zones (family_id) WHERE is_active = true;
CREATE INDEX idx_safe_zones_center ON safe_zones USING GIST (center);
CREATE TRIGGER trg_safe_zones_updated_at
  BEFORE UPDATE ON safe_zones FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE safe_zone_events (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  safe_zone_id UUID NOT NULL REFERENCES safe_zones(id) ON DELETE CASCADE,
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type   TEXT NOT NULL CHECK (event_type IN ('enter', 'exit')),
  occurred_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_safe_zone_events_user_time ON safe_zone_events (user_id, occurred_at DESC);

-- Partitioned by month so old GPS history can be dropped cheaply
CREATE TABLE location_history (
  id          UUID NOT NULL DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  point       GEOGRAPHY(Point, 4326) NOT NULL,
  accuracy_m  REAL,
  battery_pct SMALLINT CHECK (battery_pct BETWEEN 0 AND 100),
  source      TEXT NOT NULL CHECK (source IN ('ping', 'trip', 'sos', 'zone', 'auto')),
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (id, captured_at)
) PARTITION BY RANGE (captured_at);

-- Starter partitions (automate future monthly creation via cron / pg_partman)
CREATE TABLE location_history_2026_12 PARTITION OF location_history
  FOR VALUES FROM ('2026-12-01 00:00:00+00') TO ('2027-01-01 00:00:00+00');
CREATE TABLE location_history_2027_01 PARTITION OF location_history
  FOR VALUES FROM ('2027-01-01 00:00:00+00') TO ('2027-02-01 00:00:00+00');
CREATE TABLE location_history_2027_02 PARTITION OF location_history
  FOR VALUES FROM ('2027-02-01 00:00:00+00') TO ('2027-03-01 00:00:00+00');

CREATE INDEX idx_location_history_user_time ON location_history (user_id, captured_at DESC);
CREATE INDEX idx_location_history_expires ON location_history (expires_at);

CREATE TABLE transparency_logs (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id      UUID REFERENCES families(id) ON DELETE SET NULL,
  viewer_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  target_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action         TEXT NOT NULL CHECK (action IN ('ping_requested', 'location_viewed', 'history_viewed', 'sos_triggered')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at     TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_transparency_target_time ON transparency_logs (target_user_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 4. Daily Habit, Health, Live Trips & SOS Incidents
-- -----------------------------------------------------------------------------
CREATE TABLE alarms (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id       UUID REFERENCES families(id) ON DELETE CASCADE,
  created_by      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_user_ids UUID[] NOT NULL DEFAULT '{}',
  type            TEXT NOT NULL CHECK (type IN ('own', 'shared')),
  preset_key      TEXT,
  message         TEXT NOT NULL,
  location_pin    GEOGRAPHY(Point, 4326),
  location_label  TEXT,
  trigger_at      TIMESTAMPTZ NOT NULL,
  user_timezone   TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  is_loud         BOOLEAN NOT NULL DEFAULT false,
  status_by_user  JSONB NOT NULL DEFAULT '{}'::jsonb,        -- {"<user_id>":"pending|done|snoozed|missed"}
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_alarms_family_trigger ON alarms (family_id, trigger_at DESC);

CREATE TABLE medicine_reminders (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  family_id                UUID REFERENCES families(id) ON DELETE SET NULL,
  label                    TEXT NOT NULL,
  dosage_note              TEXT,
  schedule_cron            TEXT NOT NULL,
  timezone                 TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  notify_caregivers_on_miss BOOLEAN NOT NULL DEFAULT false,
  caregiver_user_ids       UUID[] NOT NULL DEFAULT '{}',
  grace_minutes            SMALLINT NOT NULL DEFAULT 30 CHECK (grace_minutes BETWEEN 5 AND 180),
  last_taken_at            TIMESTAMPTZ,
  is_active                BOOLEAN NOT NULL DEFAULT true,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_medicine_user ON medicine_reminders (user_id) WHERE is_active = true;
CREATE TRIGGER trg_medicine_updated_at
  BEFORE UPDATE ON medicine_reminders FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE live_trips (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id          UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  user_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  watcher_user_ids   UUID[] NOT NULL DEFAULT '{}',
  destination_point  GEOGRAPHY(Point, 4326) NOT NULL,
  destination_label  TEXT,
  eta_at             TIMESTAMPTZ NOT NULL,
  status             TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'arrived', 'overdue', 'cancelled')),
  started_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at           TIMESTAMPTZ
);

CREATE INDEX idx_live_trips_active ON live_trips (family_id, status) WHERE status IN ('active', 'overdue');

CREATE TABLE sos_incidents (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id            UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  triggered_by         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status               TEXT NOT NULL DEFAULT 'active'
                       CHECK (status IN ('active', 'acknowledged', 'resolved', 'false_alarm')),
  location_point       GEOGRAPHY(Point, 4326),
  location_accuracy_m  REAL,
  push_sent_count      INT NOT NULL DEFAULT 0,
  cloud_sms_sent_count INT NOT NULL DEFAULT 0,
  call_alert_count     INT NOT NULL DEFAULT 0,
  sms_cost_minor_units BIGINT NOT NULL DEFAULT 0,
  currency             CHAR(3) NOT NULL DEFAULT 'INR',
  acknowledged_by      UUID REFERENCES users(id) ON DELETE SET NULL,
  resolved_at          TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_sos_family_time ON sos_incidents (family_id, created_at DESC);
CREATE INDEX idx_sos_active ON sos_incidents (status) WHERE status = 'active';

-- -----------------------------------------------------------------------------
-- 5. Consumer Billing, SMS Quota Ledger & Idempotency
-- -----------------------------------------------------------------------------
CREATE TABLE subscriptions (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id            UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  provider             TEXT NOT NULL CHECK (provider IN ('google_play', 'apple_iap', 'razorpay', 'admin_grant')),
  provider_sub_id      TEXT UNIQUE,
  plan_tier            TEXT NOT NULL CHECK (plan_tier IN ('plus', 'pro')),
  billing_cycle        TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'yearly', 'one_time')),
  status               TEXT NOT NULL
                       CHECK (status IN ('trial', 'active', 'grace', 'paused', 'expired', 'cancelled', 'revoked')),
  is_complimentary     BOOLEAN NOT NULL DEFAULT false,
  current_period_start TIMESTAMPTZ NOT NULL,
  current_period_end   TIMESTAMPTZ NOT NULL,
  external_tx_id       TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_subscriptions_family ON subscriptions (family_id, status);
CREATE TRIGGER trg_subscriptions_updated_at
  BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE sms_usage_ledger (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id        UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  sos_incident_id  UUID REFERENCES sos_incidents(id) ON DELETE SET NULL,
  channel          TEXT NOT NULL CHECK (channel IN ('sms', 'voice_call')),
  provider         TEXT NOT NULL CHECK (provider IN ('msg91', 'twilio')),
  region           TEXT NOT NULL,
  units_used       SMALLINT NOT NULL DEFAULT 1 CHECK (units_used > 0),
  cost_minor_units BIGINT NOT NULL DEFAULT 0,
  currency         CHAR(3) NOT NULL DEFAULT 'INR',
  bucket           TEXT NOT NULL CHECK (bucket IN ('plan_quota', 'care_pass', 'emergency_buffer', 'admin_bonus')),
  delivery_status  TEXT NOT NULL DEFAULT 'queued',
  provider_msg_id  TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_sms_ledger_family_time ON sms_usage_ledger (family_id, created_at DESC);

CREATE TABLE idempotency_keys (
  key            TEXT PRIMARY KEY,
  actor_id       UUID,
  endpoint       TEXT NOT NULL,
  response_code  INT,
  response_body  JSONB,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at     TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_idempotency_expires ON idempotency_keys (expires_at);

-- -----------------------------------------------------------------------------
-- 6. Internal Admin RBAC, Approvals, Audit Logs & Feature Flags
-- -----------------------------------------------------------------------------
CREATE TABLE admin_users (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email          TEXT UNIQUE NOT NULL,
  full_name      TEXT NOT NULL,
  password_hash  TEXT NOT NULL,                              -- Argon2id
  mfa_secret_enc TEXT,                                       -- Encrypted TOTP secret
  mfa_enabled    BOOLEAN NOT NULL DEFAULT false,
  status         TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled', 'locked')),
  last_login_at  TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_admin_users_updated_at
  BEFORE UPDATE ON admin_users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE roles (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key         TEXT UNIQUE NOT NULL,
  name        TEXT NOT NULL,
  description TEXT
);

CREATE TABLE permissions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key         TEXT UNIQUE NOT NULL,
  module      TEXT NOT NULL,
  description TEXT
);

CREATE TABLE role_permissions (
  role_id       UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE admin_user_roles (
  admin_user_id UUID NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  role_id       UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  assigned_by   UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  assigned_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (admin_user_id, role_id)
);

CREATE TABLE admin_approval_requests (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requested_by UUID NOT NULL REFERENCES admin_users(id),
  approved_by  UUID REFERENCES admin_users(id),
  action_type  TEXT NOT NULL CHECK (action_type IN ('refund_high_value', 'plan_grant_long', 'hard_purge', 'rbac_change', 'sms_credit_large')),
  target_type  TEXT NOT NULL,
  target_id    TEXT NOT NULL,
  payload_json JSONB NOT NULL,
  reason       TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'expired')),
  resolved_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (approved_by IS NULL OR approved_by <> requested_by) -- Enforce maker != checker!
);

CREATE INDEX idx_approvals_status ON admin_approval_requests (status, created_at DESC);

CREATE TABLE admin_audit_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_admin_id  UUID NOT NULL REFERENCES admin_users(id),
  actor_role_keys TEXT[] NOT NULL,
  action          TEXT NOT NULL,
  target_type     TEXT NOT NULL,
  target_id       TEXT,
  ticket_ref      TEXT,
  reason          TEXT,
  before_json     JSONB,
  after_json      JSONB,
  ip_address      INET,
  user_agent      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_actor_time ON admin_audit_logs (actor_admin_id, created_at DESC);
CREATE INDEX idx_audit_target ON admin_audit_logs (target_type, target_id, created_at DESC);
CREATE TRIGGER trg_audit_append_only
  BEFORE UPDATE OR DELETE ON admin_audit_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();

CREATE TABLE feature_flags (
  key         TEXT PRIMARY KEY,                              -- e.g., sms_kill_switch_us
  enabled     BOOLEAN NOT NULL DEFAULT false,
  scope       TEXT NOT NULL DEFAULT 'global',                -- global | IN | US | EU | UK
  description TEXT,
  config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by  UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 7. Manual Plan Grants & Finance Dashboard Tables
-- -----------------------------------------------------------------------------
CREATE TABLE plan_grants (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id           UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  granted_by          UUID NOT NULL REFERENCES admin_users(id),
  approved_by         UUID REFERENCES admin_users(id),
  plan_tier           TEXT NOT NULL CHECK (plan_tier IN ('plus', 'pro')),
  grant_category      TEXT NOT NULL CHECK (grant_category IN ('promo', 'support_goodwill', 'pilot', 'partner', 'offline_invoice')),
  is_complimentary    BOOLEAN NOT NULL DEFAULT true,
  seat_limit_override SMALLINT,
  bonus_sms_credits   INT NOT NULL DEFAULT 0 CHECK (bonus_sms_credits >= 0),
  bonus_call_credits  INT NOT NULL DEFAULT 0 CHECK (bonus_call_credits >= 0),
  conflict_mode       TEXT CHECK (conflict_mode IN ('after_paid_end', 'bonus_only', 'temporary_boost')),
  starts_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at          TIMESTAMPTZ NOT NULL,
  revoked_at          TIMESTAMPTZ,
  revoked_by          UUID REFERENCES admin_users(id),
  reason              TEXT NOT NULL,
  status              TEXT NOT NULL CHECK (status IN ('pending_approval', 'scheduled', 'active', 'expired', 'revoked')),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (expires_at > starts_at)
);

CREATE INDEX idx_plan_grants_family_status ON plan_grants (family_id, status);
CREATE INDEX idx_plan_grants_expiry ON plan_grants (expires_at) WHERE status = 'active';

CREATE TABLE payout_batches (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider           TEXT NOT NULL CHECK (provider IN ('google_play', 'apple_iap', 'razorpay', 'offline_bank')),
  period_start       DATE NOT NULL,
  period_end         DATE NOT NULL,
  expected_net_minor BIGINT NOT NULL,
  settled_net_minor  BIGINT,
  currency           CHAR(3) NOT NULL,
  variance_minor     BIGINT,
  bank_ref           TEXT,
  status             TEXT NOT NULL DEFAULT 'expected' CHECK (status IN ('expected', 'settled', 'discrepancy')),
  settled_at         TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE financial_transactions (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id             UUID REFERENCES families(id) ON DELETE SET NULL,
  subscription_id       UUID REFERENCES subscriptions(id) ON DELETE SET NULL,
  provider              TEXT NOT NULL CHECK (provider IN ('google_play', 'apple_iap', 'razorpay', 'offline_bank')),
  provider_tx_id        TEXT UNIQUE NOT NULL,
  tx_type               TEXT NOT NULL CHECK (tx_type IN ('subscription', 'renewal', 'care_pass', 'refund', 'chargeback')),
  plan_tier             TEXT,
  country_code          CHAR(2) NOT NULL,
  currency              CHAR(3) NOT NULL,
  gross_minor_units     BIGINT NOT NULL,                     -- Minor units (paise/cents)
  tax_minor_units       BIGINT NOT NULL DEFAULT 0,
  tax_type              TEXT CHECK (tax_type IN ('GST_IN', 'VAT_EU', 'VAT_UK', 'SALES_TAX_US', 'NONE')),
  tax_breakdown_json    JSONB,                               -- e.g., {"cgst":..,"sgst":..,"igst":..}
  store_fee_minor_units BIGINT NOT NULL DEFAULT 0,
  net_minor_units       BIGINT NOT NULL,
  fx_rate_to_inr        NUMERIC(12, 6) NOT NULL,             -- Locked snapshot at tx time
  fx_rate_to_usd        NUMERIC(12, 6) NOT NULL,
  reconciliation_status TEXT NOT NULL DEFAULT 'pending_payout'
                        CHECK (reconciliation_status IN ('pending_payout', 'matched', 'mismatch')),
  payout_batch_id       UUID REFERENCES payout_batches(id) ON DELETE SET NULL,
  status                TEXT NOT NULL CHECK (status IN ('succeeded', 'failed', 'refunded', 'chargeback')),
  occurred_at           TIMESTAMPTZ NOT NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_fin_tx_occurred ON financial_transactions (occurred_at DESC);
CREATE INDEX idx_fin_tx_provider_recon ON financial_transactions (provider, reconciliation_status);
CREATE INDEX idx_fin_tx_country_currency ON financial_transactions (country_code, currency);

CREATE TABLE refunds_disputes (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id     UUID NOT NULL REFERENCES financial_transactions(id),
  kind               TEXT NOT NULL CHECK (kind IN ('refund', 'chargeback')),
  amount_minor_units BIGINT NOT NULL CHECK (amount_minor_units > 0),
  currency           CHAR(3) NOT NULL,
  reason             TEXT NOT NULL,
  requested_by       UUID REFERENCES admin_users(id),
  approved_by        UUID REFERENCES admin_users(id),
  provider_refund_id TEXT,
  status             TEXT NOT NULL CHECK (status IN ('pending_approval', 'processing', 'completed', 'rejected', 'won', 'lost')),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE infra_cost_entries (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  billing_month      DATE NOT NULL,                          -- First day of month
  category           TEXT NOT NULL
                     CHECK (category IN ('cloud_compute', 'db_redis', 'maps', 'otp_sms', 'cloud_sms', 'voice_call', 'monitoring', 'compliance')),
  vendor             TEXT NOT NULL,
  region             TEXT,
  amount_minor_units BIGINT NOT NULL CHECK (amount_minor_units >= 0),
  currency           CHAR(3) NOT NULL,
  fx_rate_to_inr     NUMERIC(12, 6) NOT NULL,
  notes              TEXT,
  entered_by         UUID REFERENCES admin_users(id),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_infra_costs_month ON infra_cost_entries (billing_month DESC, category);

COMMIT;
