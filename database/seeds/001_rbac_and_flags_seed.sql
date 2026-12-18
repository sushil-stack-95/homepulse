-- =============================================================================
-- HomePulse — Idempotent Seed Script: Admin RBAC Roles, Permissions & Flags
-- File: database/seeds/001_rbac_and_flags_seed.sql
--
-- PRIVACY GUARDRAIL:
--   `location:live_gps_view` is intentionally NOT assigned to ANY role.
--   Internal staff/admins cannot ping or view live GPS coordinates.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Seed Internal Admin Roles
-- -----------------------------------------------------------------------------
INSERT INTO roles (key, name, description) VALUES
  ('super_admin',      'Super Admin',      'Full platform control, RBAC management, dual-approval signer'),
  ('finance_admin',    'Finance Admin',    'Full Finance Dashboard, P&L, taxes, payouts, refunds, reconciliation'),
  ('ops_admin',        'Operations Admin', 'User lifecycle, family circle ops, capped manual plan grants, SOS metadata'),
  ('support_agent',    'Support Agent',    'Masked user/family lookup, ticket-linked PII reveal, <=7d trial extension'),
  ('compliance_dpo',   'Compliance / DPO', 'GDPR/DPDP erasure approvals, legal holds, full audit log review'),
  ('readonly_analyst', 'Read-Only Analyst','Aggregate KPIs & non-PII finance summaries only (no mutations)')
ON CONFLICT (key) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 2. Seed Granular Permissions
-- -----------------------------------------------------------------------------
INSERT INTO permissions (key, module, description) VALUES
  -- Users
  ('user:read_masked',         'users',    'Search/view users with masked PII'),
  ('user:reveal_pii',          'users',    'Reveal phone/email with mandatory ticket ref & audit log'),
  ('user:activate',            'users',    'Reactivate deactivated or suspended user'),
  ('user:deactivate',          'users',    'Soft-pause user account and revoke tokens'),
  ('user:suspend',             'users',    'Suspend user for abuse/fraud/SOS-loop hold'),
  ('user:remove_soft',         'users',    'Start 30-day soft-deletion workflow'),
  ('user:purge_hard',          'users',    'Irreversible GDPR/DPDP erasure (requires 2-person approval)'),
  -- Families
  ('family:read',              'families', 'View family roster, plan, seats & SMS usage (no GPS)'),
  ('family:add_member',        'families', 'Add user to family (consent mode / verified ticket)'),
  ('family:remove_member',     'families', 'Remove user from family atomically'),
  ('family:transfer_owner',    'families', 'Transfer family owner role to another adult member'),
  -- Plans & Credits
  ('plan:grant_manual',        'plans',    'Grant/extend/upgrade family plan manually (flagged non-revenue)'),
  ('plan:grant_sms_credits',   'plans',    'Add bonus Cloud SMS / Call alert credits'),
  ('plan:revoke_manual',       'plans',    'Revoke active manual plan grant'),
  ('plan:override_seat_limit', 'plans',    'Override default member seat cap with reason'),
  -- Safety Metadata
  ('sos:read_metadata',        'safety',   'View SOS incident counts, latency & delivery status (no GPS)'),
  -- Finance
  ('finance:view_dashboard',   'finance',  'View executive MRR, ARR, Net Revenue, Churn & P&L'),
  ('finance:view_transactions','finance',  'View transaction ledger & invoice details'),
  ('finance:manage_refunds',   'finance',  'Initiate/approve refunds & chargebacks'),
  ('finance:manage_costs',     'finance',  'Enter monthly vendor & infra OpEx costs'),
  ('finance:reconcile_payouts','finance',  'Reconcile Google Play, Apple & Razorpay payout batches'),
  ('finance:export_reports',   'finance',  'Export CSV/XLSX/PDF finance & GSTR-1/VAT reports'),
  -- Governance
  ('audit:read',               'audit',    'Read immutable admin_audit_logs'),
  ('rbac:manage_roles',        'rbac',     'Manage admin users & roles (requires 2-person approval)'),
  ('flags:manage',             'flags',    'Toggle emergency kill-switches & feature flags'),
  -- Explicit Deny Reference (never mapped to any role)
  ('location:live_gps_view',   'privacy',  'EXPLICITLY DENIED for all internal roles')
ON CONFLICT (key) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 3. Map Permissions to Roles (strictly matches Admin & RBAC spec)
-- -----------------------------------------------------------------------------
WITH mappings(role_key, perm_key) AS (
  VALUES
    -- super_admin: everything EXCEPT location:live_gps_view
    ('super_admin', 'user:read_masked'),
    ('super_admin', 'user:reveal_pii'),
    ('super_admin', 'user:activate'),
    ('super_admin', 'user:deactivate'),
    ('super_admin', 'user:suspend'),
    ('super_admin', 'user:remove_soft'),
    ('super_admin', 'user:purge_hard'),
    ('super_admin', 'family:read'),
    ('super_admin', 'family:add_member'),
    ('super_admin', 'family:remove_member'),
    ('super_admin', 'family:transfer_owner'),
    ('super_admin', 'plan:grant_manual'),
    ('super_admin', 'plan:grant_sms_credits'),
    ('super_admin', 'plan:revoke_manual'),
    ('super_admin', 'plan:override_seat_limit'),
    ('super_admin', 'sos:read_metadata'),
    ('super_admin', 'finance:view_dashboard'),
    ('super_admin', 'finance:view_transactions'),
    ('super_admin', 'finance:manage_refunds'),
    ('super_admin', 'finance:manage_costs'),
    ('super_admin', 'finance:reconcile_payouts'),
    ('super_admin', 'finance:export_reports'),
    ('super_admin', 'audit:read'),
    ('super_admin', 'rbac:manage_roles'),
    ('super_admin', 'flags:manage'),

    -- finance_admin
    ('finance_admin', 'user:read_masked'),
    ('finance_admin', 'user:reveal_pii'),        -- scoped to billing in API guard
    ('finance_admin', 'family:read'),            -- scoped to plan/seats in API guard
    ('finance_admin', 'plan:grant_manual'),
    ('finance_admin', 'plan:grant_sms_credits'),
    ('finance_admin', 'plan:revoke_manual'),
    ('finance_admin', 'finance:view_dashboard'),
    ('finance_admin', 'finance:view_transactions'),
    ('finance_admin', 'finance:manage_refunds'),
    ('finance_admin', 'finance:manage_costs'),
    ('finance_admin', 'finance:reconcile_payouts'),
    ('finance_admin', 'finance:export_reports'),
    ('finance_admin', 'audit:read'),             -- scoped to finance events in API guard

    -- ops_admin
    ('ops_admin', 'user:read_masked'),
    ('ops_admin', 'user:reveal_pii'),
    ('ops_admin', 'user:activate'),
    ('ops_admin', 'user:deactivate'),
    ('ops_admin', 'user:suspend'),
    ('ops_admin', 'user:remove_soft'),
    ('ops_admin', 'family:read'),
    ('ops_admin', 'family:add_member'),
    ('ops_admin', 'family:remove_member'),
    ('ops_admin', 'family:transfer_owner'),
    ('ops_admin', 'plan:grant_manual'),          -- capped <= 90 days in API guard
    ('ops_admin', 'plan:grant_sms_credits'),     -- capped <= 100 in API guard
    ('ops_admin', 'plan:revoke_manual'),
    ('ops_admin', 'plan:override_seat_limit'),
    ('ops_admin', 'sos:read_metadata'),
    ('ops_admin', 'audit:read'),                 -- scoped to own team in API guard
    ('ops_admin', 'flags:manage'),

    -- support_agent
    ('support_agent', 'user:read_masked'),
    ('support_agent', 'user:reveal_pii'),        -- requires ticket_ref in API guard
    ('support_agent', 'family:read'),
    ('support_agent', 'plan:grant_manual'),      -- capped <= 7 day trial extension in API guard
    ('support_agent', 'sos:read_metadata'),
    ('support_agent', 'finance:view_transactions'), -- scoped to user's own invoices in API guard

    -- compliance_dpo
    ('compliance_dpo', 'user:read_masked'),
    ('compliance_dpo', 'user:reveal_pii'),
    ('compliance_dpo', 'user:deactivate'),       -- legal holds
    ('compliance_dpo', 'user:suspend'),
    ('compliance_dpo', 'user:remove_soft'),
    ('compliance_dpo', 'user:purge_hard'),       -- maker in 2-person approval
    ('compliance_dpo', 'family:read'),
    ('compliance_dpo', 'family:remove_member'),
    ('compliance_dpo', 'sos:read_metadata'),
    ('compliance_dpo', 'audit:read'),

    -- readonly_analyst
    ('readonly_analyst', 'finance:view_dashboard') -- aggregate non-PII summaries only
)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM mappings m
JOIN roles r ON r.key = m.role_key
JOIN permissions p ON p.key = m.perm_key
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- 4. Default Emergency Kill-Switches & Operational Feature Flags
-- -----------------------------------------------------------------------------
INSERT INTO feature_flags (key, enabled, scope, description, config_json) VALUES
  ('sms_cloud_in_enabled',      true,  'IN',     'Enable MSG91 Cloud SMS for India SOS alerts', '{"max_burst_per_24h": 3}'),
  ('sms_cloud_us_enabled',      true,  'US',     'Enable Twilio Cloud SMS for US SOS alerts',    '{"max_burst_per_24h": 3}'),
  ('sms_cloud_eu_enabled',      true,  'EU',     'Enable Twilio Cloud SMS for EU SOS alerts',    '{"max_burst_per_24h": 3}'),
  ('voice_call_alerts_enabled', true,  'global', 'Enable Pro SOS Voice Call alerts',             '{"monthly_cap": 5}'),
  ('unplanned_stop_enabled',    true,  'global', 'Toggle ActivityRecognition unplanned stop',    '{"checkin_grace_sec": 180}'),
  ('maintenance_banner',        false, 'global', 'Show degraded-service banner in mobile app',   '{"message_en": "", "message_hi": ""}'),
  ('manual_grant_cap_pct',      true,  'global', 'Alert when comp Pro grants exceed % of Pro',   '{"max_pct": 5}')
ON CONFLICT (key) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 5. Security Hardening Reminder (run as DB owner after creating app role)
-- -----------------------------------------------------------------------------
-- REVOKE UPDATE, DELETE ON admin_audit_logs FROM homepulse_app;
-- GRANT SELECT, INSERT ON admin_audit_logs TO homepulse_app;

COMMIT;
