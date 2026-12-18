# HomePulse — Admin Panel, RBAC & Finance Dashboard Specification

**Document Version:** 1.0  
**Companion PRD:** [HomePulse_PRD_v2.md](file:///c:/Project/My%20Space/Projects/HomePulse/HomePulse_PRD_v2.md)  
**Target Audience:** Backend, Frontend (Admin Web), Product, Finance, Support & Compliance Teams  
**Deployment:** Separate hardened web app (`admin.homepulse.app`) backed by NestJS Admin API (`/v1/admin/*`) and PostgreSQL 16.

---

## 1. Core Design & Security Principles

1. **Zero Admin Spying (Hard Privacy Boundary):** Internal staff/admins **cannot** ping, view live GPS coordinates, or inspect family location history during normal operations. HomePulse's privacy promise (*"Jasoosi nahi"*) applies to **our own team** as well. Any lawful law-enforcement disclosure goes through a logged `compliance_dpo` offline process with dual sign-off.
2. **Complete Role Separation:** **Internal Admin RBAC** (employees operating `admin.homepulse.app`) is strictly isolated from **Consumer Family Roles** (`owner`, `adult`, `senior`, `child`, `guest`) in separate database tables, separate JWT signing keys, and separate token audiences.
3. **Immutable Audit Trail:** Every state-changing admin action (and every PII reveal / data export) writes an append-only row to `admin_audit_logs` capturing `actor_id`, `role`, `action`, `target_type`, `target_id`, `before_json`, `after_json`, `reason`, `ip_address`, `user_agent`, and `timestamp`.
4. **Maker-Checker (Dual Approval) for High-Risk Actions:** Refunds above threshold (e.g., `> ₹2,000` / `$25` / `€25`), permanent GDPR hard-deletions, manual Pro grants `> 90 days`, and RBAC role changes require a second approver (`super_admin` or `finance_admin`).
5. **Security Baseline:**
   - Mandatory **TOTP MFA / Passkey** for all admin accounts (no SMS OTP for admin login).
   - Optional IP allowlist / VPN gate for `super_admin` and `finance_admin`.
   - Short-lived Access JWT (`15 min`) + `HttpOnly; Secure; SameSite=Strict` Refresh Cookie with instant Redis revocation on logout or role downgrade.
   - **PII Masking by default:** Phone/email render as `+91 98****3210` / `r***@gmail.com`. Clicking **"Reveal PII"** requires entering a ticket/reason and fires an audit log.

---

## 2. RBAC Architecture & Permission Matrix

### A. Internal Admin Roles (`admin_users`)

| Role Key | Purpose | Typical Owner |
| :--- | :--- | :--- |
| **`super_admin`** | Full platform access, RBAC management, dual-approval signer, break-glass ops | Founder / CTO |
| **`finance_admin`** | Full Finance Dashboard, revenue/P&L, payouts, tax reports, refunds, paid-plan reconciliation | Finance Lead / Accountant |
| **`ops_admin`** | User lifecycle (activate/deactivate/suspend), family add/remove, manual plan grants (capped duration), SOS incident metadata | Operations / Ops Lead |
| **`support_agent`** | Read-only user/family lookup (masked PII), ticket-linked troubleshooting, short trial extensions (≤ 7 days), deactivate request escalation | Customer Support |
| **`compliance_dpo`** | GDPR/DPDP erasure approvals, data export verification, audit log review, abuse/legal holds | DPO / Legal Lead |
| **`readonly_analyst`** | Aggregate KPIs, cohort metrics, non-PII finance summaries (no mutations, no exports of raw PII) | Investor / Product Analyst |

### B. Granular Permission Matrix (`resource:action`)

| Permission Key | `super_admin` | `finance_admin` | `ops_admin` | `support_agent` | `compliance_dpo` | `readonly_analyst` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **`user:read_masked`** | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| **`user:reveal_pii`** *(logged)* | ✅ | 🔶 *(billing only)* | ✅ | ✅ *(with ticket)* | ✅ | ❌ |
| **`user:activate`** | ✅ | ❌ | ✅ | ❌ *(request only)* | ❌ | ❌ |
| **`user:deactivate`** | ✅ | ❌ | ✅ | ❌ *(request only)* | ✅ *(legal hold)* | ❌ |
| **`user:suspend`** | ✅ | ❌ | ✅ | ❌ | ✅ | ❌ |
| **`user:remove_soft`** | ✅ | ❌ | ✅ | ❌ | ✅ | ❌ |
| **`user:purge_hard`** *(irreversible)* | ✅ *(2-person)* | ❌ | ❌ | ❌ | ✅ *(maker)* | ❌ |
| **`family:read`** | ✅ | ✅ *(plan/seats)* | ✅ | ✅ | ✅ | ❌ |
| **`family:add_member`** | ✅ | ❌ | ✅ *(with consent)* | ❌ | ❌ | ❌ |
| **`family:remove_member`** | ✅ | ❌ | ✅ | ❌ | ✅ | ❌ |
| **`family:transfer_owner`** | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ |
| **`plan:grant_manual`** | ✅ *(any)* | ✅ *(promo/comp)* | ✅ *(≤ 90 days)* | 🔶 *(≤ 7d trial)* | ❌ | ❌ |
| **`plan:grant_sms_credits`** | ✅ | ✅ | ✅ *(capped)* | ❌ | ❌ | ❌ |
| **`plan:revoke_manual`** | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| **`plan:override_seat_limit`** | ✅ | ❌ | ✅ *(with reason)* | ❌ | ❌ | ❌ |
| **`sos:read_metadata`** *(no GPS)* | ✅ | ❌ | ✅ | ✅ | ✅ | ❌ |
| **`finance:view_dashboard`** | ✅ | ✅ | ❌ | ❌ | ❌ | 🔶 *(aggregate only)* |
| **`finance:view_transactions`** | ✅ | ✅ | ❌ | 🔶 *(user's own)* | ❌ | ❌ |
| **`finance:manage_refunds`** | ✅ *(approver)* | ✅ *(≤ cap / maker)* | ❌ | ❌ | ❌ | ❌ |
| **`finance:manage_costs`** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **`finance:reconcile_payouts`** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **`finance:export_reports`** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **`audit:read`** | ✅ | 🔶 *(finance)* | 🔶 *(own team)* | ❌ | ✅ *(full)* | ❌ |
| **`rbac:manage_roles`** | ✅ *(2-person)* | ❌ | ❌ | ❌ | ❌ | ❌ |
| **`location:live_gps_view`** | ❌ **DENIED** | ❌ **DENIED** | ❌ **DENIED** | ❌ **DENIED** | ❌ **DENIED** | ❌ **DENIED** |

*Legend: `✅` Allowed · `🔶` Conditional / Scoped · `❌` Denied*

### C. Consumer App Roles (Reference — Isolated from Admin RBAC)

| Family Role | Permissions Inside Family Circle |
| :--- | :--- |
| **`owner`** | Manage invites, approve/remove members, upgrade/manage family subscription, create/edit safe zones, transfer ownership, dissolve circle |
| **`adult`** | Ping members (if not paused), send/respond to shared alarms, trigger SOS, leave circle anytime |
| **`senior`** | Same core safety permissions inside Senior Simple Mode UI; large SOS & "I'm Safe" controls |
| **`child`** *(Phase 2)* | Can trigger SOS, share status, respond to alarms; cannot remove owner or disable required safety rules (subject to DPDP/COPPA consent) |
| **`guest`** *(24h Pass)* | Read-only current pin & SOS alerts only; auto-expires at 24h; no history, no safe-zone edits, no loud alarms |

---

## 3. Admin Operational Solutions & Workflows

### Solution 1: Manual Plan Provisioning (`plan:grant_manual`)
Admin can provide, upgrade, extend, downgrade, or revoke a family's plan directly from the Family Detail page (for VIP families, support recovery, pilots, influencer/partner accounts, or offline B2B/society deals).

- **Inputs Required:** Target `family_id`, `plan_tier` (`free`/`plus`/`pro`), `duration_days` or `expires_at`, optional `seat_limit_override`, optional `bonus_sms_credits` & `bonus_call_credits`, `grant_category` (`promo` | `support_goodwill` | `pilot` | `partner` | `offline_invoice`), **mandatory `reason`**.
- **Critical Billing Guardrails:**
  1. **Zero MRR Distortion:** Every manual grant writes `is_complimentary = true` and `plan_source = 'admin_grant'` (unless tied to an `offline_invoice` entry recorded in Finance). It **never** inflates store MRR or subscription revenue charts — it appears in a dedicated **"Granted / Complimentary Families"** metric!
  2. **Store Subscription Conflict Handling:** If the family already has an active Google Play / Apple IAP / Razorpay paid subscription, the UI **blocks blind overwrite** and displays:
     - *Option A:* Queue manual grant **after** current paid period ends.
     - *Option B:* Keep paid subscription active and grant **bonus SMS credits / seat override** only.
     - *Option C:* Attach temporary tier boost (e.g., Plus → Pro for 30 days) without cancelling the user's store billing.
  3. **Auto-Reversion on Expiry:** BullMQ scheduled job checks `plan_grants.expires_at`; upon expiry, family automatically reverts to active paid store tier or `free` (without deleting data—excess safe zones/members become read-only until adjusted).
  4. **Approval Rule:** Grants of `Pro > 90 days` or `bonus_sms_credits > 100` go into `pending_approval` queue for `super_admin` sign-off.
  5. **User Notification:** Sends a transparent in-app/email notice: *"Your family was upgraded to HomePulse Pro until {date} by HomePulse Support."*

```mermaid
flowchart TD
    A["Admin submits Manual Plan Grant"] --> B{"Active Paid Store Sub?"}
    B -- Yes --> C["Show Conflict Resolver (Queue / Bonus Credits / Boost)"]
    B -- No --> D{"Pro > 90d or SMS > 100?"}
    C --> D
    D -- Yes --> E["Queue Maker-Checker Approval (super_admin)"]
    D -- No --> F["Create plan_grant (is_complimentary=true)"]
    E -- Approved --> F
    E -- Rejected --> G["Log Rejection in Audit Trail"]
    F --> H["Update families.plan_tier & SMS Bucket + Notify Owner"]
    H --> I["Schedule Expiry Job (Auto-Revert at expires_at)"]
```

---

### Solution 2: User Lifecycle Management (Activate / Deactivate / Suspend / Remove)

| State / Action | What Happens Immediately | Reversible? | Data Retention |
| :--- | :--- | :---: | :--- |
| **`activate`** (`user:activate`) | Re-enables login, restores active status, requires user to re-verify push token & permissions on next open. Cannot re-activate a `deleted` (hard-purged) user. | — | Full data intact |
| **`deactivate`** (`user:deactivate`) | **Soft pause:** Revokes all active JWT/refresh tokens & push tokens; sets `sharing_status = offline`; pauses shared alarms, medicine alerts & safe-zone notifications; hides user from pings. Family owner sees *"Account temporarily inactive"*. | ✅ Yes | Preserved (up to retention policy) |
| **`suspend`** (`user:suspend`) | Used for abuse/spam/fraud/SOS-loop holds. Same locks as `deactivate` plus **blocks self-reactivation** and flags `device_id`/phone for review. Supports optional auto-unsuspend timestamp. | ✅ Yes (admin only) | Preserved for investigation |
| **`remove` — Soft Delete** (`user:remove_soft`) | Marks `account_status = pending_deletion`, removes user from **all** family circles, revokes billing hooks & tokens, starts **30-day recovery/grace window** (in case of accidental removal or dispute). | ✅ Within 30 days | Scrubbed from active queries |
| **`purge` — Hard Delete** (`user:purge_hard`) | **GDPR / DPDP Right to Erasure:** Requires `compliance_dpo` + `super_admin` dual approval. Irreversibly deletes/anonymizes PII across PostgreSQL, Redis, location history, device tokens, and marks financial invoices **anonymized** (keeping only legally required tax/accounting rows without personal contact info). | ❌ **Irreversible** | Legal tax ledger retained (anonymized) |

**Mandatory Safety Checks Before Deactivating or Removing a User:**
1. **Active SOS Check:** If user currently has an `active` SOS incident, UI displays a **critical red warning** requiring explicit confirmation + reason before deactivation/removal.
2. **`family_owner` Ownership Guardrail:** If the user is the `owner` of a family with other members, admin **must** either **transfer ownership** to another adult member or explicitly choose **dissolve circle** first.
3. **Active Paid Subscriber Guardrail:** Warns admin if the user pays for the family's active Google Play/Apple subscription so billing support can advise them to cancel in Play/App Store (since stores do not let backend APIs cancel every subscription state silently).

---

### Solution 3: Family Circle Management (Add / Remove / Move Members)

#### A. Admin: Add User to a Family (`family:add_member`)
- **Use Cases:** Assisting elderly parents who struggle with invite codes, migrating a family from support tickets, or resolving failed invites.
- **Safety & Anti-Stalking Guardrail:** Admin **cannot** silently drop an arbitrary stranger into a family to view their location!
  - Flow defaults to **`mode = 'pending_consent'`**: creates a `family_members` row in `pending_approval` and sends an in-app/SMS/email confirmation to **both** the target user and the `family_owner`.
  - **Direct Add (`active` immediately)** is permitted **only** when a verified consent checkbox + support ticket reference is attached (e.g., documented phone/email consent from both parties), and **still sends immediate push/email notifications** to both the user and all family members (*"{Name} was added by HomePulse Support"*).
- **Seat Limit Validation:** Checks `active_member_count < family.seat_limit`. If full, prompts admin to either upgrade/override `seat_limit` (with reason) or ask owner to free a seat.
- **Multi-Circle Check:** Respects the user's max circle limit (Free 2 / Plus 3 / Pro 5).
- **Duplicate Check:** Prevents adding a user who is already `active` or `pending_approval` in that family.

#### B. Admin: Remove User from a Family (`family:remove_member`)
- **Use Cases:** Abuse/harassment report, estranged member, duplicate account cleanup, expired guest pass cleanup, seat limit downsizing.
- **What Happens Atomically (DB Transaction):**
  1. Checks `active` SOS incident (warning if active) and `owner` role (requires ownership transfer or circle dissolution first).
  2. Sets `family_members.membership_status = 'removed'`, logs `removal_reason` and `removed_by`.
  3. Immediately revokes the removed user's Redis cache permissions for that family's safe zones, live trips, alarms, and transparency logs.
  4. Cancels pending shared alarms targeting that user in that family and updates `applies_to_user_ids` on safe zones.
  5. Writes immutable `admin_audit_logs` record and notifies the `family_owner` + removed user (optionally **silent notice delay** if flagged as domestic-safety case by `compliance_dpo`).

#### C. Additional Family Ops Controls
- **Transfer Ownership** (`family:transfer_owner`) — atomic swap of `owner` → `adult` and target `adult` → `owner`.
- **Regenerate / Revoke Invite Code** — immediately invalidates compromised invite links.
- **View Family Plan & Usage Summary** — seat usage, safe-zone count, Cloud SMS used vs remaining, last active timestamp (no GPS coordinates!).
- **Freeze / Dissolve Circle** — trust & safety emergency freeze.

---

## 4. Full Finance Dashboard Specification

### A. Global Controls & Normalization
- **Date Range Picker:** Today, 7D, 30D, MTD, QTD, YTD, Custom Range, plus **Compare to Previous Period (% delta)**.
- **Multi-Currency Toggle:** View everything in **INR (₹)**, **USD ($)**, or **EUR (€)**, or **Native Currency Only**.
  - *Accounting Rule:* Every transaction locks its **snapshot FX rate (`fx_rate_to_inr`, `fx_rate_to_usd`) at transaction time** so historical revenue reports never shift when exchange rates fluctuate.
- **Filters:** Region (`IN` / `US` / `EU` / `UK`), Plan Tier (`Plus` / `Pro` / `Care Pass`), Billing Cycle (`Monthly` / `Yearly` / `One-Time`), Channel (`Google Play` / `Apple IAP` / `Razorpay`), Paid vs Granted toggle.

### B. Dashboard Modules & KPIs

#### 1. Executive Summary (Top KPI Strip)
| KPI Card | Exact Definition | Why It Matters |
| :--- | :--- | :--- |
| **Gross Bookings** | Total customer payments collected (incl. GST/VAT) | Top-line cash demand |
| **Net Revenue (Recognized)** | Gross − Taxes (GST/VAT) − Store/Gateway Fees − Refunds | True earned revenue |
| **MRR (Paid Only)** | Monthly recurring value of **active paid** subs (annual normalized ÷ 12; **excludes `admin_grant` & `trial`**) | Core growth metric |
| **ARR** | `MRR × 12` | Investor / valuation metric |
| **Active Paid Families** | Distinct families with active paid status (`Plus` / `Pro`) | Real paying base |
| **Granted / Comp Families** | Distinct families on `admin_grant` or `trial` *(separate KPI!)* | Tracks giveaway burn |
| **ARPU / ARPPU** | Net Revenue ÷ Total Families / Paid Families | Monetization efficiency |
| **Net Profit / Margin %** | Net Revenue − Direct Variable Costs − Infra OpEx | True profitability |
| **Logo & Revenue Churn %** | Lost paid families / MRR ÷ start-of-period base | Retention health |
| **Revenue at Risk** | Subs in `grace_period` / `account_hold` / failed renewal | Immediate recovery opportunity |

#### 2. Revenue & Growth Analytics Charts
- **MRR Waterfall:** New MRR + Expansion (Plus → Pro) + Reactivation − Contraction (Pro → Plus) − Churned MRR = Ending MRR.
- **Region & Channel Split:** Stacked bar/donut comparing **India vs US vs EU** and **Google Play vs Apple IAP vs Razorpay**.
- **Monthly vs Yearly Mix** & **Trial → Paid Conversion Funnel** (`Install → Family Created → Trial Started → First Paid Renewal → Month 2 Retained`).
- **Cohort Retention Heatmap:** Monthly signup cohorts showing % still paying at M1, M2, M3, M6, M12.
- **Care Pass Add-On Tracker:** Count & revenue of SMS packs vs 24h Guest Passes.

#### 3. Unit Economics, Cost & P&L View *(Critical for Safety Apps!)*
Tracks **exact variable costs vs revenue per region and per plan tier** so you immediately catch unprofitable markets or SMS abuse:

| P&L Line Item | Source | Granularity |
| :--- | :--- | :--- |
| **Gross Revenue** | Store / Razorpay webhooks | Region, Plan, Channel |
| **Less: Indirect Taxes (GST / VAT / Sales Tax)** | Tax table + Store settlement reports | Country / Indian State (CGST/SGST/IGST) |
| **Less: Store & Payment Gateway Fees** | Play (15%/11% UCB), Apple (15%), Razorpay (~2% + GST) | Channel |
| **Less: Refunds & Chargebacks** | Store Voided Purchases / App Store Notifications / Razorpay | Region, Reason |
| **= Net Revenue** | Computed | — |
| **Less: Cloud SMS Cost** | `sms_usage_ledger` (MSG91 IN / Twilio US & EU) | **Per Family & Per Plan** |
| **Less: Voice Call Alert Cost** | `sms_usage_ledger` (Twilio Voice) | Per Family |
| **Less: Auth OTP SMS Cost** | Auth provider logs | Region |
| **Less: Maps / Geocoding API Cost** | Manual/API billing import | Monthly |
| **= Contribution Margin (₹ / %)** | Computed | **Margin per Paid Family** |
| **Less: Fixed OpEx** | `infra_cost_entries` (Cloud DB, Redis, Servers, Monitoring, Apple/DLT/A2P fees amortized) | Monthly |
| **= Operating Net Profit (EBITDA)** | Computed | Monthly / YTD |

#### 4. Transactions, Invoices & Reconciliation Ledger
- **Searchable/Filterable Ledger:** Transaction ID, Provider Tx ID, Family ID, User (masked PII), Region, Plan, Gross, Tax, Fee, Net, Currency, FX Snapshot, Status (`succeeded`, `pending`, `refunded`, `chargeback`, `failed`), Reconciliation Status (`matched`, `pending_payout`, `mismatch`, `missing_webhook`).
- **Store Payout & Settlement Tracker:** Tracks platform payout lag (**Google Play** ~15th of next month, **Apple** ~33 days post-fiscal month, **Razorpay** T+2 days). Matches expected bank deposit vs actual settlement CSV import and highlights FX variance or fee discrepancies.
- **Tax & Invoice Center:**
  - **India GST View:** HSN/SAC code summary (`998314` / `998439` — confirm with CA), B2C state-wise CGST/SGST/IGST split, monthly GSTR-1 export CSV.
  - **EU VAT & US Sales Tax:** Summary showing taxes withheld by MoR (Apple/Google) vs direct web sales (Razorpay/future Stripe).
- **Refunds & Chargebacks Queue:** Initiated via `finance_admin`, enforces **maker-checker** approval above threshold, automatically updates subscription status/entitlement, logs reason (`accidental`, `service_issue`, `duplicate`, `fraud`, `goodwill`), and tracks chargeback win/loss rate.

#### 5. Automated Finance & Fraud Alerts
- **SMS Margin Spike:** Alert if any single family's SMS+Call cost exceeds **40% of their monthly plan price**.
- **OTP SMS Pumping Alert:** Spike in `/auth/otp/send` from unusual prefixes/countries.
- **Refund / Chargeback Spike:** Refund rate `> 3%` in 7 days or `> 0.75%` chargeback rate.
- **Webhook Desync / Missing Settlement:** Provider payment un-reconciled `> 48 hours` (Razorpay) or missing monthly payout batch (Play/Apple).
- **Manual Grant Budget Alert:** Total active `admin_grant` Pro families exceeds configured cap (e.g., `> 5%` of total Pro families).

#### 6. Export & Accounting Integration
- Export filtered reports as **CSV**, **Excel (`.xlsx`)**, or **Executive P&L PDF** (audit-logged on every export).
- Accounting-ready column mapping for **Zoho Books / Tally (India)** and **QuickBooks / Xero (US/EU)**.

---

## 5. Admin, RBAC & Finance Database Schema (PostgreSQL)

### RBAC & Audit Tables
```sql
CREATE TABLE admin_users (
  id              UUID PRIMARY KEY,
  email           TEXT UNIQUE NOT NULL,
  full_name       TEXT NOT NULL,
  password_hash   TEXT NOT NULL,             -- Argon2id
  mfa_secret_enc  TEXT NOT NULL,             -- Encrypted TOTP secret
  mfa_enabled     BOOLEAN NOT NULL DEFAULT false,
  status          TEXT NOT NULL,             -- active | disabled | locked
  last_login_at   TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE roles (
  id          UUID PRIMARY KEY,
  key         TEXT UNIQUE NOT NULL,          -- super_admin, finance_admin, ops_admin...
  name        TEXT NOT NULL,
  description TEXT
);

CREATE TABLE permissions (
  id          UUID PRIMARY KEY,
  key         TEXT UNIQUE NOT NULL,          -- plan:grant_manual, finance:view_dashboard...
  module      TEXT NOT NULL
);

CREATE TABLE role_permissions (
  role_id       UUID REFERENCES roles(id) ON DELETE CASCADE,
  permission_id UUID REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE admin_user_roles (
  admin_user_id UUID REFERENCES admin_users(id) ON DELETE CASCADE,
  role_id       UUID REFERENCES roles(id) ON DELETE CASCADE,
  assigned_by   UUID REFERENCES admin_users(id),
  assigned_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (admin_user_id, role_id)
);

CREATE TABLE admin_approval_requests (
  id              UUID PRIMARY KEY,
  requested_by    UUID NOT NULL REFERENCES admin_users(id),
  approved_by     UUID REFERENCES admin_users(id),
  action_type     TEXT NOT NULL,             -- refund_high_value | plan_grant_long | hard_purge | rbac_change
  target_type     TEXT NOT NULL,
  target_id       UUID NOT NULL,
  payload_json    JSONB NOT NULL,
  reason          TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'pending', -- pending | approved | rejected | expired
  resolved_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Append-only: REVOKE UPDATE, DELETE from app DB role!
CREATE TABLE admin_audit_logs (
  id              UUID PRIMARY KEY,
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
```

### Plan Grants & Finance Tables
```sql
CREATE TABLE plan_grants (
  id                  UUID PRIMARY KEY,
  family_id           UUID NOT NULL REFERENCES families(id),
  granted_by          UUID NOT NULL REFERENCES admin_users(id),
  approved_by         UUID REFERENCES admin_users(id),
  plan_tier           TEXT NOT NULL,         -- plus | pro
  grant_category      TEXT NOT NULL,         -- promo | support_goodwill | pilot | partner | offline_invoice
  is_complimentary    BOOLEAN NOT NULL DEFAULT true,
  seat_limit_override INT,
  bonus_sms_credits   INT NOT NULL DEFAULT 0,
  bonus_call_credits  INT NOT NULL DEFAULT 0,
  conflict_mode       TEXT,                  -- after_paid_end | bonus_only | temporary_boost
  starts_at           TIMESTAMPTZ NOT NULL,
  expires_at          TIMESTAMPTZ NOT NULL,
  revoked_at          TIMESTAMPTZ,
  revoked_by          UUID REFERENCES admin_users(id),
  reason              TEXT NOT NULL,
  status              TEXT NOT NULL          -- pending_approval | scheduled | active | expired | revoked
);

CREATE TABLE financial_transactions (
  id                    UUID PRIMARY KEY,
  family_id             UUID REFERENCES families(id),
  subscription_id       UUID REFERENCES subscriptions(id),
  provider              TEXT NOT NULL,       -- google_play | apple_iap | razorpay | offline_bank
  provider_tx_id        TEXT UNIQUE NOT NULL,
  tx_type               TEXT NOT NULL,       -- subscription | renewal | care_pass | refund | chargeback
  plan_tier             TEXT,
  country_code          TEXT NOT NULL,
  currency              TEXT NOT NULL,       -- INR | USD | EUR | GBP
  gross_minor_units     BIGINT NOT NULL,     -- e.g., 9900 = ₹99.00
  tax_minor_units       BIGINT NOT NULL DEFAULT 0,
  tax_type              TEXT,                -- GST_IN | VAT_EU | SALES_TAX_US | NONE
  tax_breakdown_json    JSONB,               -- {"cgst":..,"sgst":..,"igst":..}
  store_fee_minor_units BIGINT NOT NULL DEFAULT 0,
  net_minor_units       BIGINT NOT NULL,
  fx_rate_to_inr        NUMERIC(12,6) NOT NULL,
  fx_rate_to_usd        NUMERIC(12,6) NOT NULL,
  reconciliation_status TEXT NOT NULL DEFAULT 'pending_payout', -- pending_payout | matched | mismatch
  payout_batch_id       UUID,
  status                TEXT NOT NULL,       -- succeeded | failed | refunded | chargeback
  occurred_at           TIMESTAMPTZ NOT NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE payout_batches (
  id                    UUID PRIMARY KEY,
  provider              TEXT NOT NULL,
  period_start          DATE NOT NULL,
  period_end            DATE NOT NULL,
  expected_net_minor    BIGINT NOT NULL,
  settled_net_minor     BIGINT,
  currency              TEXT NOT NULL,
  variance_minor        BIGINT,
  bank_ref              TEXT,
  status                TEXT NOT NULL,       -- expected | settled | discrepancy
  settled_at            TIMESTAMPTZ
);

CREATE TABLE refunds_disputes (
  id                    UUID PRIMARY KEY,
  transaction_id        UUID NOT NULL REFERENCES financial_transactions(id),
  kind                  TEXT NOT NULL,       -- refund | chargeback
  amount_minor_units    BIGINT NOT NULL,
  currency              TEXT NOT NULL,
  reason                TEXT NOT NULL,
  requested_by          UUID REFERENCES admin_users(id),
  approved_by           UUID REFERENCES admin_users(id),
  provider_refund_id    TEXT,
  status                TEXT NOT NULL,       -- pending_approval | processing | completed | rejected | won | lost
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE infra_cost_entries (
  id                    UUID PRIMARY KEY,
  billing_month         DATE NOT NULL,       -- first day of month
  category              TEXT NOT NULL,       -- cloud_compute | db_redis | maps | otp_sms | cloud_sms | monitoring | compliance
  vendor                TEXT NOT NULL,       -- aws | gcp | twilio | msg91 | sentry...
  region                TEXT,
  amount_minor_units    BIGINT NOT NULL,
  currency              TEXT NOT NULL,
  fx_rate_to_inr        NUMERIC(12,6) NOT NULL,
  notes                 TEXT,
  entered_by            UUID REFERENCES admin_users(id),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

---

## 6. Admin REST API Endpoints (Mapped to RBAC Permissions)

| Method & Endpoint | Required Permission | Audit Action / Notes |
| :--- | :--- | :--- |
| **Auth & Admin RBAC** | | |
| `POST /v1/admin/auth/login` | Public (MFA req) | Rate-limited, Argon2id + TOTP |
| `POST /v1/admin/auth/logout` | Authenticated | Revokes JWT + refresh token in Redis |
| `GET /v1/admin/roles` | `rbac:manage_roles` | Lists roles & permission matrix |
| `POST /v1/admin/admins` | `rbac:manage_roles` *(2-person)* | Creates admin user & assigns role |
| `PATCH /v1/admin/admins/:id/roles` | `rbac:manage_roles` *(2-person)* | Revokes user sessions on role change |
| **User Lifecycle** | | |
| `GET /v1/admin/users` | `user:read_masked` | Search by ID/status/region; PII masked |
| `POST /v1/admin/users/:id/reveal-pii` | `user:reveal_pii` | Ticket ref + reason mandatory |
| `POST /v1/admin/users/:id/activate` | `user:activate` | Logs before/after state |
| `POST /v1/admin/users/:id/deactivate` | `user:deactivate` | Revokes all sessions/push tokens |
| `POST /v1/admin/users/:id/suspend` | `user:suspend` | Optional expiry + abuse hold flag |
| `DELETE /v1/admin/users/:id` | `user:remove_soft` | 30-day soft delete + owner/SOS check |
| `POST /v1/admin/users/:id/purge` | `user:purge_hard` *(2-person)* | GDPR/DPDP irreversible erasure |
| **Family Management** | | |
| `GET /v1/admin/families` | `family:read` | Filters: tier, source, region, status |
| `GET /v1/admin/families/:id` | `family:read` | Roster, plan, SMS usage *(no GPS!)* |
| `POST /v1/admin/families/:id/members` | `family:add_member` | Consent mode + seat limit check |
| `DELETE /v1/admin/families/:id/members/:userId` | `family:remove_member` | Ownership/SOS check + atomic revoke |
| `POST /v1/admin/families/:id/transfer-owner` | `family:transfer_owner` | Atomic role swap + audit log |
| `POST /v1/admin/families/:id/rotate-invite` | `family:add_member` | Invalidates old invite code |
| **Manual Plan Provisioning** | | |
| `POST /v1/admin/families/:id/plan-grants` | `plan:grant_manual` | Conflict resolver + 2-person rule |
| `POST /v1/admin/families/:id/sms-credits` | `plan:grant_sms_credits` | Adds SMS/call buffer credits |
| `POST /v1/admin/plan-grants/:grantId/revoke` | `plan:revoke_manual` | Immediate revert to paid/free tier |
| `GET /v1/admin/plan-grants` | `family:read` | Active, scheduled, expired grants |
| **Finance Dashboard & Ops** | | |
| `GET /v1/admin/finance/summary` | `finance:view_dashboard` | MRR, ARR, Net Rev, Churn, Granted KPIs |
| `GET /v1/admin/finance/waterfall` | `finance:view_dashboard` | New/Expansion/Churn MRR breakdown |
| `GET /v1/admin/finance/pnl` | `finance:view_dashboard` | Full P&L incl. SMS, fees, taxes, OpEx |
| `GET /v1/admin/finance/unit-economics` | `finance:view_dashboard` | Margin per region/plan & SMS abuse list |
| `GET /v1/admin/finance/transactions` | `finance:view_transactions` | Paginated filterable ledger |
| `GET /v1/admin/finance/payouts` | `finance:reconcile_payouts` | Expected vs settled store batches |
| `POST /v1/admin/finance/payouts/reconcile` | `finance:reconcile_payouts` | Upload Play/Apple/Razorpay CSV |
| `POST /v1/admin/finance/refunds` | `finance:manage_refunds` | Direct ≤ cap, else maker-checker |
| `POST /v1/admin/finance/costs` | `finance:manage_costs` | Record monthly vendor/infra costs |
| `GET /v1/admin/finance/export` | `finance:export_reports` | CSV / XLSX / PDF (audit-logged) |
| **Approvals & Audit** | | |
| `GET /v1/admin/approvals` | Role-scoped | Pending maker-checker queue |
| `POST /v1/admin/approvals/:id/decision` | Approver role | Approve/reject (actor ≠ requester!) |
| `GET /v1/admin/audit-logs` | `audit:read` | Immutable search by actor/target/date |

---

## 7. Admin Console UI — Navigation & Key Screens

```text
admin.homepulse.app
├── Overview (Ops KPIs, Pending Approvals Badge, Active Alert Banners)
├── Users
│   ├── Directory (Filters: active / deactivated / suspended / pending_deletion)
│   └── User Detail (Profile [Masked], Devices, Multi-Circle Memberships, Actions: Activate/Deactivate/Suspend/Remove/Purge)
├── Families
│   ├── Family Circles (Filters: plan_tier, plan_source [paid vs granted], region, seat usage)
│   └── Family Detail (Roster, Add/Remove Member, Transfer Owner, Rotate Invite, Plan Grant Modal, SMS Usage Gauge)
├── Plan Grants & Credits (Active, Scheduled, Expiring Soon, Grant Categories, Revoke)
├── Safety Incidents (SOS Metadata Only — Count, Delivery Latency, SMS Status — NO GPS MAP)
├── Finance Dashboard
│   ├── Executive Overview (MRR, ARR, Net Rev, Paid vs Granted, FX Toggle, Churn)
│   ├── Revenue & Cohorts (MRR Waterfall, Channel/Region Split, Funnel, Retention Heatmap)
│   ├── Unit Economics & P&L (Contribution Margin, SMS Cost per Family, Fixed OpEx Entry)
│   ├── Transactions & Invoices (Ledger, GST/VAT Summary, GSTR-1 Export)
│   ├── Payouts & Reconciliation (Google Play / Apple / Razorpay Settlement Matching)
│   └── Refunds & Chargebacks (Queue, Maker-Checker Approvals, Dispute Tracker)
├── Approvals Queue (Maker-Checker: High-Value Refunds, Pro >90d Grants, Hard Purges, RBAC)
├── Audit & Compliance (Immutable Audit Logs, PII Reveal Log, GDPR/DPDP Deletion Tracker)
└── Settings & RBAC (Admin Users, Role Matrix, MFA Status, Cost/SMS Alert Thresholds)
```

---

## 8. Implementation Rollout Plan (Admin & Finance)

| Milestone | Scope |
| :--- | :--- |
| **Admin v1 (MVP Launch — Weeks 9–11)** | Admin login + MFA, core RBAC (`super_admin`, `finance_admin`, `ops_admin`, `support_agent`), `admin_audit_logs`, User Activate/Deactivate/Suspend/Remove, Family Add/Remove/Transfer Owner, Manual Plan Grants (with conflict resolver & expiry job), Core Finance Dashboard (MRR, Net Rev, Paid vs Granted, Transactions ledger, SMS cost tracker). |
| **Admin v2 (Post-Launch / iOS Phase)** | Full Maker-Checker UI, GDPR/DPDP automated hard-purge orchestration, Payout CSV Reconciliation (Google/Apple/Razorpay), GSTR-1/VAT exports, Unit Economics anomaly alerts, `compliance_dpo` & `readonly_analyst` dashboards. |
