# HomePulse — Project Architecture, Folder Structure & Engineering Starter Plan

This guide translates [HomePulse_PRD_v2.md](file:///c:/Project/My%20Space/Projects/HomePulse/HomePulse_PRD_v2.md) and [HomePulse_Admin_RBAC_Finance_Spec.md](file:///c:/Project/My%20Space/Projects/HomePulse/HomePulse_Admin_RBAC_Finance_Spec.md) into a clean monorepo ready for parallel development (**Backend**, **Mobile**, **Admin Web**, and **Database**).

---

## 1. Recommended Monorepo Structure

```text
HomePulse/
├── docs/                                # (or root PRD/spec markdown files)
│   ├── HomePulse_PRD_v2.md
│   └── HomePulse_Admin_RBAC_Finance_Spec.md
├── database/
│   ├── migrations/
│   │   └── 001_initial_schema.sql       # PostgreSQL 16 + PostGIS + partitions + triggers
│   └── seeds/
│       └── 001_rbac_and_flags_seed.sql  # 6 roles, 26 permissions, kill-switch flags
├── apps/
│   ├── backend/                         # NestJS (TypeScript) + BullMQ + Redis + pg
│   │   ├── src/
│   │   │   ├── common/
│   │   │   │   ├── guards/              # ConsumerJwtGuard, AdminJwtGuard, PermissionsGuard
│   │   │   │   ├── interceptors/        # AuditLogInterceptor, IdempotencyInterceptor, PiiMasker
│   │   │   │   └── utils/               # fx.ts, invite-code.ts, timezone.ts
│   │   │   ├── config/                  # env validation (zod), database, redis
│   │   │   ├── modules/
│   │   │   │   ├── auth/                # Google/Apple Sign-In, Phone OTP, session revocation
│   │   │   │   ├── users/               # Profile, devices, readiness flags, export/delete
│   │   │   │   ├── families/            # Multi-circle, invites, approval, owner transfer, guest pass
│   │   │   │   ├── location/            # On-demand ping, PostGIS history, transparency logs
│   │   │   │   ├── safe-zones/          # Geofence CRUD, enter/exit events, per-member rules
│   │   │   │   ├── alarms/              # Shared alarm CRUD + BullMQ delayed jobs
│   │   │   │   ├── medicine/            # Reminders + missed-dose caregiver alerts
│   │   │   │   ├── trips/               # Walk With Me live trips + ETA overdue checks
│   │   │   │   ├── sos/                 # Hold/countdown incidents, pause override, SMS fallback
│   │   │   │   ├── billing/             # Play Billing, Apple IAP, Razorpay webhooks, SMS quota
│   │   │   │   ├── admin/               # Admin login/MFA, RBAC, approvals, user/family ops, grants
│   │   │   │   ├── finance/             # MRR/ARR, waterfall, P&L, reconciliation, GSTR-1/VAT export
│   │   │   │   └── flags/               # Emergency kill-switches & feature flags
│   │   │   ├── providers/
│   │   │   │   ├── push/                # FCM (Android) + APNs (iOS) adapter
│   │   │   │   ├── sms/                 # SmsGateway interface + Msg91Adapter + TwilioAdapter
│   │   │   │   └── maps/                # Reverse geocoding + Redis cache
│   │   │   └── workers/                 # BullMQ workers (alarms, grant expiry, guest expiry, TTL purge)
│   │   └── test/
│   ├── mobile/                          # Flutter (Android MVP first, iOS Phase 2)
│   │   └── lib/
│   │       ├── core/
│   │       │   ├── db/                  # Drift (SQLite) tables & offline retry queue
│   │       │   ├── security/            # flutter_secure_storage (JWT), instant wipe helper
│   │       │   ├── prefs/               # SharedPreferences (lang, senior_mode, onboarding)
│   │       │   ├── network/             # Dio + token refresh + Idempotency-Key interceptor
│   │       │   ├── permissions/         # Progressive onboarding + OEM battery wizard
│   │       │   └── l10n/                # English (en) + Hindi (hi) ARB strings
│   │       └── features/
│   │           ├── auth/
│   │           ├── home_map/
│   │           ├── families/            # Multi-circle switcher + 1-tap WhatsApp parent invite
│   │           ├── alarms/              # Own (local) + Shared alarms
│   │           ├── medicine/            # Local-first reminders + Art. 9 consent toggle
│   │           ├── sos/                 # 2s hold/countdown, Assisted SMS, Emergency Medical Card
│   │           ├── trips/               # Walk With Me foreground service
│   │           ├── senior_mode/         # Simplified 3-button high-contrast UI
│   │           ├── readiness_check/     # Dry-run test + Readiness Score (X/5)
│   │           └── billing/
│   └── admin-web/                       # Next.js (App Router, TypeScript, Tailwind)
│       └── src/
│           ├── app/
│           │   ├── login/               # Email + Password + TOTP MFA
│           │   ├── (dashboard)/
│           │   │   ├── overview/
│           │   │   ├── users/           # Masked PII, reveal modal, activate/deactivate/suspend/purge
│           │   │   ├── families/        # Roster, add/remove member, plan grant modal, SMS gauge
│           │   │   ├── plan-grants/
│           │   │   ├── safety-meta/     # SOS metadata only (NO GPS MAP)
│           │   │   ├── finance/         # Overview, Waterfall, P&L, Ledger, Payouts, Refunds
│           │   │   ├── approvals/       # Maker-checker queue
│           │   │   ├── audit-logs/
│           │   │   └── settings/        # RBAC roles + Emergency kill-switch flags
│           └── lib/                     # Typed API client, permission gate hooks, FX formatter
└── infra/
    ├── docker-compose.yml               # Local PostgreSQL 16 + PostGIS + Redis
    └── scripts/                         # DB migration runner & monthly partition creator
```

---

## 2. Key Architectural Patterns to Implement Early

### A. SMS Provider Adapter Pattern (`apps/backend/src/providers/sms/`)
Keeps vendor switching and failover trivial without touching SOS business logic:

```ts
export interface SmsSendResult {
  provider: 'msg91' | 'twilio';
  providerMsgId: string;
  units: number;
  costMinorUnits: number;
  currency: 'INR' | 'USD' | 'EUR';
}

export interface SmsGateway {
  sendSosSms(input: {
    toE164: string;
    region: 'IN' | 'US' | 'EU' | 'UK';
    senderName: string;
    mapsUrl: string;
    templateKey: 'sos_alert' | 'sos_resolved';
  }): Promise<SmsSendResult>;
}
```
- Before sending, check `feature_flags` (`sms_cloud_in_enabled`, `sms_cloud_us_enabled`, `sms_cloud_eu_enabled`) and record every send into `sms_usage_ledger`.

### B. `Idempotency-Key` Middleware
Enforce `Idempotency-Key` (UUID generated per button press on mobile) on:
- `POST /v1/sos/trigger` (prevents duplicate Cloud SMS charges on weak networks!)
- `POST /v1/alarms`
- `POST /v1/billing/verify-play` & `verify-apple`
- `POST /v1/admin/families/:id/plan-grants`
- `POST /v1/admin/finance/refunds`

Backed by the `idempotency_keys` table (24h TTL cleanup job).

### C. Safety Readiness Score (No GPS Needed by Support)
Compute a simple `0–5` score from `user_devices`:
1. `location_perm_status === 'always'` (+1)
2. `push_perm_status === 'granted'` (+1)
3. `battery_opt_exempt === true` (+1) *(Android)*
4. `exact_alarm_perm_status === 'granted'` (+1) *(Android)*
5. `last_active_at` within last 24h (+1)

Show **"4/5 Ready — Tap to fix Battery Optimization"** in the mobile app and display **only those boolean flags** inside Admin Support (zero location coordinates exposed).

### D. Strict Token Isolation (Consumer vs Admin)
- **Consumer JWT:** Signed with `CONSUMER_JWT_SECRET`, `aud: 'homepulse-app'`.
- **Admin JWT:** Signed with `ADMIN_JWT_SECRET`, `aud: 'homepulse-admin'`, includes `role_keys[]`, TTL `15 min`, refresh in `HttpOnly; Secure; SameSite=Strict` cookie.
- Both validate revocation via Redis on sensitive mutations (instant logout / role downgrade / deactivate).

---

## 3. Real-Device OEM Test Matrix (Mandatory Before Beta)

Emulators do **not** reproduce aggressive background kills. Test On-Demand Ping, Shared Alarms, SOS, and Unplanned Stop on at least **1 device from each OEM**:

| OEM / OS | What Specifically Breaks | Verify Checklist |
| :--- | :--- | :--- |
| **Xiaomi (MIUI / HyperOS)** | Autostart off + aggressive MIUI Battery Saver kills FCM data pushes | Autostart guide + Battery "No restrictions" + Lock in Recents |
| **Oppo / Realme / OnePlus (ColorOS)** | Deep sleep cancels background jobs & delays alarms | Auto-launch toggle + Background activity allowed |
| **Vivo (Funtouch / OriginOS)** | Blocks background location & custom alarm sound | High background power consumption allowed |
| **Samsung (One UI)** | "Deep sleeping apps" freezes app after 3 days unused | Add HomePulse to "Never sleeping apps" |
| **Google Pixel (Stock Android 14/15)** | Doze mode & `SCHEDULE_EXACT_ALARM` revocation | Test fresh install with exact alarm denied & granted |
| **iPhone (iOS 17/18 — Phase 2)** | Force-swipe kills silent pushes; DND silences alerts | Cached pin + Time-Sensitive notification fallback |

---

## 4. Recommended Next Build Order
1. Start local DB via Docker (`postgis/postgis:16-3.4` + `redis:7-alpine`), run `001_initial_schema.sql` and `001_rbac_and_flags_seed.sql`.
2. Export NestJS **OpenAPI / Swagger** spec so Flutter & Next.js Admin build against mocked/real endpoints in parallel.
3. Implement **Admin Auth + RBAC + Audit Interceptor** first, then **Users/Families/Plan Grants** and **Core Finance Summary**.
4. Build Android **Auth → Family Join → Ping → Alarms → SOS → Readiness Check → Senior Mode**, then run the 14-day closed beta with 12+ testers.
