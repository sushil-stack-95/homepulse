# Product Requirements Document (PRD): HomePulse — v2.0

**Document Version:** 2.0 *(Updated with Technical Fixes, Compliance, Admin Solutions, RBAC & Finance Spec)*  
**Brand Name:** **HomePulse** (*"Ghar ki dhadkan / quick check-in"*)  
**Play Store Title:** `HomePulse: Family Safety & SOS` *(30 chars)*  
**Short Description:** `Private family check-ins, shared alarms, safe zones & SOS. Ad-free.` *(67 chars)*  
**Project Type:** Mobile App (**Android MVP first**, **iOS Phase 2**) + **Web Admin & Finance Console**  
**Target Markets:** **India** (Tier 1, 2 & 3 Cities), **United States**, & **Europe** (UK, EU)  
**Languages:** English (Global), Hindi (India MVP)  
**Core Positioning:** *"Jasoosi nahi, Parivaar ki Dekhbhaal"* — Privacy-First, Ad-Free, Battery-Friendly Family Safety & Daily Coordination Hub.

> **Companion Document:** For the full **Admin Panel, RBAC Permission Matrix, User/Family Operations, Audit Logging, and Finance Dashboard**, see [HomePulse_Admin_RBAC_Finance_Spec.md](file:///c:/Project/My%20Space/Projects/HomePulse/HomePulse_Admin_RBAC_Finance_Spec.md).

---

## 1. Product Vision, Pillars & Non-Goals

Existing competitors (*Life360*, *iSharing*, *Findmykids*) typically come with heavy data collection, $9.99–$24.99/month pricing, invasive tracking UX, and high battery drain.

### 4 Core Pillars
1. **Zero Data Selling, Zero Ads & Mutual Transparency:** No ads or ad SDKs on any tier. No hidden tracking. Clear active/paused status (with reason) and a **"Who Viewed My Location"** transparency log.
2. **Low Battery & Sustainable Cost:** On-demand location pings + opportunistic telemetry + foreground service **only** during active SOS / Walk With Me sessions (instead of constant 24/7 GPS polling).
3. **Global + India-Specific Reliability:** Assisted SMS fallback when offline/weak network, Cloud SMS auto-alerts on paid tiers, Hindi/English UI, and **Senior Simple Mode** (large accessible controls).
4. **Daily Habit Loop (Uninstall Protection):** **Shared Family Alarms**, **Ring My Phone**, and **Medicine Reminders** drive everyday family utility beyond emergencies.

### Explicit Non-Goals (Out of Scope for v1 / MVP)
- **Not a replacement for emergency services** (`112` India / `911` US / `999` UK / `112` EU) — mandatory disclaimer in onboarding, SOS screen, and Terms of Service.
- No continuous 24/7 covert background tracking or "spy mode".
- No crash/impact detection, live audio eavesdropping, or video streaming in MVP.
- **No Admin Live GPS Tracking:** Internal staff/admins cannot fetch or view a user's live coordinates (see RBAC spec for strict privacy guardrails).

---

## 2. User Personas & Success Metrics (KPIs)

### Primary Personas
1. **Caregiver Adult (India, 28–45):** Coordinates aging parents and kids in the same or different cities; values Senior Mode, Hindi UI, and Medicine Reminders.
2. **Privacy-First Family Parent (US/EU, 30–50):** Wants Life360 alternative without data brokering, ads, or teen resentment; values mutual consent and pause reasons.
3. **Senior Member (60+):** Needs oversized, high-contrast buttons, voice cues, and simple "I'm Safe" / "Help" actions.
4. **Young Adult / Student (18–26):** Often belongs to **multiple circles** (parents + spouse/roommates); values pause timers and anti-spam controls.

### Success Metrics (KPIs)
| Metric | Target (MVP / Beta) | Notes |
| :--- | :--- | :--- |
| **On-Demand Ping Success Rate** | ≥ 90% (Android foreground/exempted) · ≥ 70% (OEM background) | Separate SLA tracked per OS & OEM |
| **SOS Delivery Latency (p95)** | < 5 sec (Push) · < 15 sec (Cloud SMS) | Measured from trigger to provider ACK |
| **Permission Completion Rate** | ≥ 65% during progressive onboarding | Location + Notifications + Exact Alarm |
| **Day-7 / Day-30 Retention** | ≥ 40% / ≥ 25% | Driven by Shared Alarms & check-ins |
| **Free → Paid Conversion (Family)** | 5–6% (India) · 7–10% (US/EU) | Measured across 90-day cohort |
| **Crash-Free Sessions** | ≥ 99.5% | Firebase Crashlytics / Sentry |

---

## 3. Global & India Plan Matrix (Ad-Free, Fair-Use Caps)

### Regional Pricing Overview (Per Family Circle)

| Plan Tier | India (INR, incl. 18% GST) | United States (USD) | Europe (EUR, incl. avg VAT) | Yearly Price & Exact Discount |
| :--- | :--- | :--- | :--- | :--- |
| **Free (Care Basic)** | **₹0** | **$0** | **€0** | — |
| **Plus (Family Smart)** | **₹49 / mo** | **$2.99 / mo** | **€2.49 / mo** | ₹499/yr (**15.1% off**) · $28.99/yr (**19.2% off**) · €23.99/yr (**19.7% off**) |
| **Pro (Full Protection)** | **₹99 / mo** | **$4.99 / mo** | **€3.99 / mo** | ₹999/yr (**15.9% off**) · $47.99/yr (**19.9% off**) · €38.99/yr (**18.6% off**) |
| **Care Pass (Add-On)** | **₹29** | **$0.99** | **€0.99** | One-time: **25 Cloud SMS** *(IN)* / **15 Cloud SMS** *(US/EU)* OR **24h Guest Pass** |

> **Important Unit Economics Fix:** Replacing "Unlimited Cloud SMS + Call Alert" with **fair-use caps** prevents runaway Twilio/MSG91 costs on 8-member families and accidental/abuse triggers.

### Feature Comparison Matrix

| Module / Feature | Free | Plus | Pro |
| :--- | :--- | :--- | :--- |
| **Family Circle Size** | Max **3 members** | Up to **5 members** | Up to **8 members** (+ Guest Pass) |
| **Ads & Ad-SDKs** | **100% Ad-Free** | **100% Ad-Free** | **100% Ad-Free** |
| **Multi-Circle Membership** | Join up to 2 circles | Join up to 3 circles | Join up to 5 circles |
| **Location Fetch** | **On-Demand Ping** (30s cooldown) | On-Demand + **Smart Auto-Tracking** | On-Demand + **Live Trip ("Walk With Me")** |
| **Status + Pause Reason** | Full access (Timer + Reason Chips) | Full access | Full access |
| **Safe-Zone Alerts** | **1 Safe Zone** (e.g., Home) | **5 Safe Zones** | **Unlimited Safe Zones** (per-member rules) |
| **Unplanned Stop Detection** | No | **15-min fixed + 2-Step Check-in** | **Custom (10/15/30 min) + 2-Step Check-in** |
| **Location History** | Current pin only | **7 Days** | **30 Days** |
| **One-Tap Emergency SOS** | Siren Push + **Assisted SMS Fallback** *(pre-filled)* | Siren Push + **10 Cloud Auto-SMS / mo** | Siren Push + **50 Cloud Auto-SMS / mo** + **5 Call Alerts / mo** |
| **Shared Family Alarms** | Unlimited *Own* + **2 active Shared** | **Unlimited Shared** + Map Pin | **Unlimited Shared** + Done/Missed Alert |
| **Low-Battery Warning** | Opportunistic badge (< 20%) | **Low-battery server alert (< 20%)** | **Low-battery + last-known pin alert (< 20% & < 10%)** |
| **Ring My Phone** | 3 times / day | **Unlimited** (anti-spam rate limit) | **Unlimited** (anti-spam rate limit) |
| **Medicine Reminders** | 2 local reminders | 5 reminders | **Unlimited + Missed-Dose Family Alert** |
| **Transparency Log** | Last 24 hrs | 7 Days | 30 Days |
| **Senior Simple Mode** | Full access | Full access | Full access |
| **Admin Manual Grant** | Eligible *(promo / support / pilot)* | Eligible *(non-revenue flagged)* | Eligible *(non-revenue flagged)* |

---

## 4. Core User Flows, OS Realism & Edge Cases

### A. On-Demand One-Tap Location Ping *(Platform-Aware)*
1. **Request:** Member A taps **"Get Live Location"** on Member B's card.
2. **Backend Validation:** API checks active membership, `sharing_status` (if `paused`, returns reason + `paused_until` and stops), cooldown (30s Redis TTL), and writes an immutable entry to `transparency_logs`.
3. **Android Path:** Sends High-Priority FCM Data-Only push. App attempts one-shot `FusedLocationProviderClient` fetch and responds with `lat, lng, accuracy, battery, captured_at`.
4. **iOS Path *(OS Reality Handling)*:** APNs strictly throttles silent pushes (`content-available: 1`) and drops them if the app was force-swiped closed. Backend immediately returns **last-known cached pin + staleness badge** (*"Updated 14m ago — Refreshing…"*), sends a silent push, and if no response arrives within 15s, optionally sends a visible **Time-Sensitive notification** asking Member B to tap to share live location.
5. **Android OEM Resilience:** Onboarding detects Xiaomi/Oppo/Vivo/Realme/Samsung and shows a guided **Battery Optimization & Autostart** checklist so silent pushes aren't silently killed.

### B. Status Toggle + Reason System
- **4 States:** `active`, `paused`, `offline`, `permission_off`.
- **Pause Timer:** `1 hr` / `3 hrs` / `Until Tomorrow Morning` (uses user's **`timezone`**, auto-resumes via scheduler).
- **Quick Reason Chips (Optional):** *Saving battery*, *Resting / Sleeping*, *In Meeting / Exam*, *Need personal time*, or *Custom note (max 60 chars)*.
- **Permission Revoked Detection:** If OS revokes Location (`Always Allow`), Notifications, or Exact Alarms, app updates state to `permission_off`, surfaces an in-app fix banner, and notifies family only of the state change (not covertly).

### C. Shared Family Alarm System *(Store-Compliant)*
- **Types:** `own` (local alarm — zero server cost) vs `shared` (BullMQ delayed job + high-priority FCM/APNs push).
- **Android Permission Policy:** Use user-granted **`SCHEDULE_EXACT_ALARM`** (avoid `USE_EXACT_ALARM`, which Google Play restricts to dedicated alarm-clock/calendar apps). Provide graceful fallback + clear notification prompt if exact alarm permission is denied.
- **iOS Notification Policy:** Use **Time-Sensitive Notifications** (`interruption-level: time-sensitive`). Do **not** depend on Apple's **Critical Alerts** entitlement for everyday alarms (Apple typically rejects non-emergency uses).
- **Actions on Ring:** **Done / On My Way** (notifies creator) or **10 Min Snooze**.
- **Anti-Spam & Safety:** Global *"Allow loud alarms from family"* toggle, per-member mute, quiet hours, and backend rate limit (e.g., max 5 loud alarms/hour per sender).

### D. Unplanned Stop Detection *(With 2-Step Check-in on All Tiers)*
- Uses `ActivityRecognitionClient` (**Android**) and `CMMotionActivityManager` (**iOS**).
- Outside any Safe Zone: speed `< 3 km/h` and GPS drift `< 100m` for configured duration (`15 min` on Plus; `10/15/30 min` on Pro) starts `stationary_since`.
- **2-Step Check-in (Mandatory on both Plus & Pro):** First prompts **the user's own device** (*"Everything okay?"* with *I'm Safe* / *Need Help*). If unacknowledged after 3 minutes, alerts the family circle. Reduces false positives from traffic, clinics, and cafes.

### E. One-Tap Emergency SOS & Fallback
- **Trigger:** **2-second Hold** OR **3-second Cancelable Countdown** (also accessible from Senior Mode & home-screen widget).
- **Pause Override:** If the **triggering user** is `paused`, SOS auto-switches them to `active` and starts a **Foreground Service** (Android) / active session (iOS) for live location updates until resolved.
- **Notification & SMS Fallback:**
  - **Free Tier:** High-priority Siren Push + **Assisted SMS Fallback** (`ACTION_SENDTO` / `MFMessageComposeViewController` — pre-filled message + Google Maps link + `112/911/999` quick-dial button; user taps Send due to Play/iOS SMS policies).
  - **Plus / Pro Tiers:** Siren Push + **Backend Cloud Auto-SMS** (MSG91 IN / Twilio US & EU) within fair-use quota + **Call Alert** (Pro, up to 5/mo). **Safety Guarantee:** Active SOS alerts always bypass quota hard-stops if an emergency add-on buffer applies, with fraud/loop rate-limiting (`max 3 SOS Cloud SMS bursts/24h` before manual review).
- **Incident Resolution:** Alert stays `active` until triggering user marks **"I'm Safe"** or family responder acknowledges.

### F. Live Trip ("Walk With Me") — Pro
- User starts a trip with destination pin + ETA (or duration timer) and selects watchers inside their circle.
- App runs a visible **Foreground Service** streaming location every 15–30 seconds only for the trip's duration.
- Auto-closes on arrival (geofence hit) or manual stop; triggers **"ETA Missed — Check In"** alert if overdue by 5+ minutes with no response.

### G. Medicine Reminders & Missed-Dose Family Alert
- Local-first reminders (`own`) with dosage note, schedule, and mark **Taken** / **Snooze 15m**.
- **Pro Missed-Dose Alert:** If unconfirmed after configurable grace window (e.g., 30 min), sends a soft push to designated caregiver(s).
- **Compliance Note:** Medicine notes are **Health / Special Category Data (GDPR Art. 9)** — require explicit opt-in toggle and display a disclaimer (*"Not medical advice"*).

### H. 24h Guest Pass (Care Pass Add-On / Pro)
- Grants temporary circle visibility (read-only pin + SOS alerts, **no** history export, **no** safe-zone edits, **no** loud alarms) to a trusted contact (e.g., driver, relative, trip buddy).
- Hard-expires automatically at `expires_at` (24 hours) via background job; immediately revokes access and logs expiration.

### I. Low-Battery Last-Pin *(Realistic Opportunistic Design)*
- Because iOS and aggressive Android battery savers block guaranteed background wake-ups at exact percentages (15% / 5%), the app reports battery % on every heartbeat/location update.
- Server fires **Low-Battery Warning** when battery drops below **20%** (Plus/Pro) and a **Critical Battery Last-Known Pin** alert below **10%** (Pro), clearly displaying the timestamp of the last captured pin.

### J. Anti-Stalking, Invite Security & Senior Mode
- **Invite Security:** 8-character alphanumeric codes (e.g., `HMP-7K4Q9X2A`) expiring in **24 hours**, single-use or capped, with **Owner Approval required** before the joiner can view any member location.
- **Right to Leave:** Any adult member can tap **"Leave Circle"** at any time without admin approval. (If the `family_owner` leaves, ownership transfers or the circle dissolves cleanly.)
- **Senior Simple Mode Spec:** Minimum touch targets `≥ 56dp`, high-contrast WCAG AA+ palette, `1.3x–1.5x` scalable font, single-screen layout with 3 primary buttons (**Call Family**, **I'm Safe**, **Hold for SOS**), optional Hindi/English voice confirmation.

---

## 5. Tech Stack & Architecture (Locked Decisions)

| Layer | Choice | Rationale |
| :--- | :--- | :--- |
| **Mobile App** | **Flutter** *(Android MVP first, iOS Phase 2)* | Single codebase, strong plugin ecosystem for location/notifications/i18n, consistent Senior Mode UI |
| **Admin & Finance Web** | **Next.js (TypeScript) + Tailwind CSS** | Separate hardened deployment (`admin.homepulse.app`), SSR/API proxy, strict CSP & RBAC guards |
| **Backend API & Jobs** | **Node.js (NestJS, TypeScript)** + **BullMQ** | Strong typing, structured RBAC guards/interceptors, reliable delayed queues for alarms/expiries/SOS retries |
| **Real-Time & Cache** | **Redis (Managed)** | Live presence, rate limiting, cooldown TTLs, BullMQ queues, session revocation blacklist |
| **Primary Database** | **PostgreSQL 16 + PostGIS** | Superior fit for **geofencing**, **ACID financial/billing transactions**, **RBAC**, and **immutable audit logs** |
| **Push & Auth** | **FCM + APNs** · **Google/Apple Sign-In + Verified Phone OTP** | Sign in with Apple required (App Store Guideline 4.8) whenever offering Google Sign-In |
| **Maps & Geocoding** | **Google Maps SDK (Android)** / **Apple Maps or Google Maps (iOS)** | Cached reverse geocoding on pin tap only (Redis + DB cache) |
| **SMS & Voice Providers** | **MSG91 (India, DLT)** · **Twilio (US/EU, A2P 10DLC)** | Regional deliverability + cost tracking tagged per family/transaction |
| **Security & Encryption** | **TLS 1.3 in transit**, **AES-256 at rest**, **Argon2id** (admin passwords), **TOTP MFA** | Accurate, auditable security posture (no misleading E2EE claim) |

---

## 6. Core Database Schema (PostgreSQL + PostGIS)

> **Admin, RBAC, Audit & Finance tables** are defined in detail in [HomePulse_Admin_RBAC_Finance_Spec.md](file:///c:/Project/My%20Space/Projects/HomePulse/HomePulse_Admin_RBAC_Finance_Spec.md).

### Consumer App Core Tables

1. **`users`**
   - `id` (UUID PK), `name`, `phone` (nullable, E.164, unique), `email` (unique), `auth_provider` (`google`|`apple`|`phone`), `account_status` (`active`|`deactivated`|`suspended`|`pending_deletion`|`deleted`), `country_code` (`IN`|`US`|`GB`|`DE`...), `timezone` (IANA, e.g. `Asia/Kolkata`), `language` (`en`|`hi`), `senior_mode` (bool), `date_of_birth` / `age_verified_band` (`under_13`|`13_17`|`18_plus`), `sharing_status` (`active`|`paused`|`offline`|`permission_off`), `paused_until`, `pause_reason`, `pause_note` (max 60), `allow_loud_alarms` (bool), `health_data_consent_at` (nullable), `battery_pct`, `last_location` (`GEOGRAPHY(Point,4326)`), `last_location_accuracy_m`, `last_location_at`, `deactivated_at`, `deactivation_reason`, `created_at`, `updated_at`.
2. **`user_devices`** *(multi-device support)*
   - `id`, `user_id` FK, `device_id`, `platform` (`android`|`ios`), `os_version`, `app_version`, `push_token`, `battery_opt_exempt` (bool), `location_perm_status`, `push_perm_status`, `exact_alarm_perm_status`, `last_active_at`, `revoked_at`.
3. **`families`**
   - `id` (UUID PK), `name`, `region` (`IN`|`US`|`EU`), `status` (`active`|`dissolved`|`frozen`), `plan_tier` (`free`|`plus`|`pro`), `plan_source` (`free`|`google_play`|`apple_iap`|`razorpay`|`admin_grant`|`trial`), `plan_expires_at`, `seat_limit` (default by tier, overridable by admin grant), `invite_code` (8+ char), `invite_expires_at`, `created_at`, `updated_at`.
4. **`family_members`** *(replaces single `family_id` on `users` — supports multi-circle!)*
   - `id`, `family_id` FK, `user_id` FK, `role` (`owner`|`adult`|`senior`|`child`|`guest`), `membership_status` (`pending_approval`|`active`|`removed`|`left`|`expired`), `added_by_type` (`self_invite`|`owner`|`admin`), `added_by_id`, `muted_alarm_from` (bool), `guest_expires_at` (nullable), `joined_at`, `removed_at`, `removal_reason`.
   - Unique index on `(family_id, user_id)` where active/pending.
5. **`safe_zones`** & **`safe_zone_events`**
   - `safe_zones`: `id`, `family_id`, `name`, `center` (`GEOGRAPHY(Point,4326)`), `radius_meters`, `notify_on_enter`, `notify_on_exit`, `applies_to_user_ids` (UUID[] — per-member rules).
   - `safe_zone_events`: `id`, `safe_zone_id`, `user_id`, `event_type` (`enter`|`exit`), `occurred_at`.
6. **`location_history`** *(partitioned by month + automated retention purge)*
   - `id`, `user_id`, `point` (`GEOGRAPHY(Point,4326)`), `accuracy_m`, `battery_pct`, `source` (`ping`|`trip`|`sos`|`zone`|`auto`), `captured_at`, `expires_at` *(7d Plus / 30d Pro)*.
7. **`transparency_logs`** *(Core Pillar — immutable)*
   - `id`, `family_id`, `viewer_user_id`, `target_user_id`, `action` (`ping_requested`|`location_viewed`|`history_viewed`|`sos_triggered`), `created_at`, `expires_at`.
8. **`alarms`**
   - `id`, `family_id`, `created_by`, `target_user_ids` (UUID[]), `type` (`own`|`shared`), `preset_key`, `message`, `location_pin` (optional `GEOGRAPHY` + label), `trigger_at` (UTC), `user_timezone`, `is_loud`, `status_by_user` (JSONB: `pending`/`done`/`snoozed`/`missed`).
9. **`medicine_reminders`**
   - `id`, `user_id`, `family_id` (nullable), `label`, `dosage_note`, `schedule_cron`, `timezone`, `notify_caregivers_on_miss` (bool), `caregiver_user_ids` (UUID[]), `grace_minutes`, `last_taken_at`, `active`.
10. **`live_trips`** *(Walk With Me)*
    - `id`, `family_id`, `user_id`, `watcher_user_ids` (UUID[]), `destination_point`, `destination_label`, `eta_at`, `status` (`active`|`arrived`|`overdue`|`cancelled`), `started_at`, `ended_at`.
11. **`sos_incidents`**
    - `id`, `family_id`, `triggered_by`, `status` (`active`|`acknowledged`|`resolved`|`false_alarm`), `location_point`, `push_sent_count`, `cloud_sms_sent_count`, `call_alert_count`, `sms_cost_minor_units`, `currency`, `acknowledged_by`, `resolved_at`, `created_at`.
12. **`subscriptions`** & **`sms_usage_ledger`**
    - `subscriptions`: `id`, `family_id`, `provider` (`google_play`|`apple_iap`|`razorpay`|`admin_grant`), `provider_sub_id` (unique), `plan_tier`, `billing_cycle` (`monthly`|`yearly`|`one_time`), `status` (`trial`|`active`|`grace`|`paused`|`expired`|`cancelled`|`revoked`), `current_period_start`, `current_period_end`, `is_complimentary` (bool), `external_tx_id`.
    - `sms_usage_ledger`: `id`, `family_id`, `sos_incident_id`, `channel` (`sms`|`voice_call`), `provider` (`msg91`|`twilio`), `region`, `units_used`, `cost_minor_units`, `currency`, `bucket` (`plan_quota`|`care_pass`|`emergency_buffer`), `delivery_status`, `created_at`.

### 6.1 Client (Local Device DB) vs Server DB Ownership & Sync Strategy

**Rule of Thumb:** Keep **offline, personal, fast, zero-cost** data on the phone's local DB; keep **shared, security-critical, billing, audit, and RBAC** data strictly on the server (**PostgreSQL + Redis** as Single Source of Truth).

| Module / Data | User Level (Local Device DB) | Server Level (PostgreSQL / Redis) |
| :--- | :--- | :--- |
| **UI & App Settings** | Language (`en`/`hi`), Senior Mode toggle, theme, onboarding flags, OEM battery-wizard status | Backup copy (`language`, `senior_mode`, `timezone`) for restore on new device |
| **Auth & Tokens** | Encrypted JWT/Refresh tokens (`flutter_secure_storage`), `device_id`, push token | Token hashes, active sessions, device revocation, login history, MFA |
| **Own Alarms (Personal)** | **Full local CRUD** (`AlarmManager` / iOS Local Notification) — ₹0 cost, works offline | Optional lightweight backup for device migration |
| **Shared Family Alarms** | Read-only cached copy + local ring scheduling | **Master record**, BullMQ scheduler, FCM/APNs push, `done`/`snooze`/`missed` sync |
| **Medicine Reminders** | **Local-first schedule & ringing** + offline `taken` queue *(SQLCipher optional)* | Backup + **Pro Missed-Dose Caregiver Alert** (`schedule`, `grace_minutes`, `health_data_consent_at`) |
| **Safe Zones (Geofence)** | Synced copy for OS geofence registration + debounce timer | **Master record** (PostGIS), per-member rules, `safe_zone_events` |
| **Location & Battery** | Last 1–2 pins + **offline retry queue** (flushed on reconnect) | `last_location` (Redis/PG), `location_history` (7d/30d retention + TTL auto-purge) |
| **Status & Pause Reason** | Last selected reason chips + pending offline toggle | Master `sharing_status`, `paused_until` **auto-resume timer**, family broadcast |
| **Emergency SOS** | Cached emergency contacts (**offline Assisted SMS Fallback**) + last-known GPS pin | `sos_incidents`, pause override, Cloud SMS/Call trigger, delivery status & cost ledger |
| **Live Trip ("Walk With Me")** | Local GPS buffer during brief network drops | Master trip state, ETA overdue scheduler, watcher broadcast |
| **Transparency Log** | Read-only cached list | **Immutable master log** (`transparency_logs`) |
| **Family & Members** | Read-only cached roster for fast UI render | **Master authority:** `families`, `family_members`, invites, approval, ownership transfer |
| **Plans, Credits & Billing** | Display-only cache (UI badges) | **100% Server Authority:** `subscriptions`, `plan_grants`, `sms_usage_ledger`, webhooks |
| **Admin, RBAC & Audit** | **None** (never shipped to consumer app) | **100% Server Only:** `admin_users`, `roles`, `permissions`, `admin_audit_logs`, Finance tables |

**Sync & Security Rules:**
- **Local-First (Write Local → Sync Server):** `own` alarms, `own` medicine reminders, UI prefs, offline SOS/location retry queue.
- **Server-First (Server Validates → Cache Local):** Family membership, invite codes, `shared` alarms, safe zones, plan/credits, `transparency_logs`, admin actions.
- **Never Trust Client Authority:** Server always re-validates `plan_tier`, `seat_limit`, `sms_credits`, `role`, `family` membership, and `UTC` expiry timestamps on every protected API call (prevents tampered/rooted client bypass).
- **Recommended Flutter Local Stack:** **`Drift` (SQLite)** for structured offline data/queues (optional **SQLCipher** for sensitive medicine notes), **`flutter_secure_storage`** (Android Keystore / iOS Keychain) for tokens, and **`SharedPreferences`** for non-sensitive UI flags.
- **Instant Local Wipe:** On Logout, Admin Deactivation, or Removal from Family, the server revokes Redis sessions and sends a silent push so the app immediately wipes local family roster, safe zones, and cached history.

---

## 7. Key REST API Endpoints (Mobile Consumer API)

*(All Admin, RBAC, User/Family Management, and Finance APIs are documented in [HomePulse_Admin_RBAC_Finance_Spec.md](file:///c:/Project/My%20Space/Projects/HomePulse/HomePulse_Admin_RBAC_Finance_Spec.md).)*

- **Auth & Account:** `POST /v1/auth/google`, `POST /v1/auth/apple`, `POST /v1/auth/otp/send`, `POST /v1/auth/otp/verify`, `POST /v1/auth/refresh`, `POST /v1/auth/logout`, `POST /v1/devices/register`, `GET /v1/user/export` *(GDPR Art. 20)*, `DELETE /v1/user/account`
- **Family & Membership:** `POST /v1/families`, `POST /v1/families/join`, `POST /v1/families/:id/members/:memberId/approve`, `POST /v1/families/:id/leave`, `DELETE /v1/families/:id/members/:memberId`, `POST /v1/families/:id/transfer-owner`, `POST /v1/families/:id/guest-pass`
- **Location, Status & Logs:** `POST /v1/location/request`, `POST /v1/location/update`, `GET /v1/location/history`, `PATCH /v1/user/status`, `GET /v1/transparency-logs`
- **Alarms & Health:** `POST /v1/alarms`, `GET /v1/alarms`, `PATCH /v1/alarms/:id/respond`, `POST /v1/medicine-reminders`, `PATCH /v1/medicine-reminders/:id/taken`
- **Safety & Trips:** `POST /v1/sos/trigger`, `POST /v1/sos/:id/acknowledge`, `POST /v1/sos/:id/safe-now`, `POST /v1/trips/start`, `PATCH /v1/trips/:id/complete`, `POST /v1/safe-zones`, `GET /v1/safe-zones`
- **Billing:** `POST /v1/billing/verify-play`, `POST /v1/billing/verify-apple`, `POST /v1/billing/razorpay-webhook`, `GET /v1/billing/status`

---

## 8. Revised Global Revenue, Tax & P&L Estimate (10,000 MAU)

Assumptions at **10,000 MAU** (~**2,500 Family Circles**, avg 4 members/family), **blended 50/50 Plus+Pro tier mix**, **FX:** `$1 = ₹85`, `€1 = ₹92`:

| Market | Total Families | Paid Families | Blended Gross Price | Gross Revenue (₹) | Est. Tax Deduction | Store Fee (15% Small Biz)* | Net Revenue (₹) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **India** | 1,250 | 75 (~6%) | ₹74 *(₹49/₹99)* | ₹5,550 | 18% GST → ₹4,703 | −₹706 | **~₹3,998** |
| **US** | 750 | 75 (~10%) | $3.99 *(₹339)* | ₹25,436 | Store handles sales tax | −₹3,815 | **~₹21,621** |
| **Europe** | 500 | 40 (~8%) | €3.24 *(₹298)* | ₹11,923 | ~20% avg VAT → ₹9,936 | −₹1,490 | **~₹8,446** |
| **Total** | **2,500** | **190** | — | **₹42,909 / mo** | — | — | **~₹34,064 / mo** |

*\*Apple/Google 15% Small Business Program applies up to $1M/yr. Note: India UCB lowers Play fee by 4% (to 11%) but adds Razorpay fee (~2% + GST), so MVP starts with Play Billing / Apple IAP for simplicity.*

### Realistic Monthly Operating Cost (10,000 MAU — Production Grade)
| Cost Item | Monthly (₹) | Notes |
| :--- | :--- | :--- |
| **Cloud Infra (App + Managed PostgreSQL + Redis + Backups)** | ~₹6,500 | No single-VPS point of failure for an SOS app |
| **Maps & Cached Geocoding** | ~₹1,000 | Basic SDK pins + Redis-cached reverse geocoding |
| **FCM / APNs Push** | ₹0 | Free tier |
| **Cloud SMS + Call Alerts (Fair-Use Caps, US/EU/IN)** | ~₹5,500 | Includes Twilio number rentals + SOS bursts + auth OTP |
| **Monitoring, Error Tracking & Admin Hosting** | ~₹1,500 | Uptime checks, Sentry, Next.js admin |
| **Total Monthly Infra/OpEx** | **~₹14,500 / mo** | Excludes amortized annual compliance/store fees* |
| **Estimated Operating Profit (10K MAU)** | **~₹19,564 / mo** | **~₹2.35 Lakh/yr** (scales sharply with US/EU share) |

*\*One-time/Annual Fixed Setup Costs to budget separately: Apple Developer ($99/yr), Google Play ($25 once), India TRAI DLT (~₹5,900/yr), US A2P 10DLC (~$15–$20 setup + ~$1.50–$10/mo campaign fee).*

---

## 9. Compliance, Privacy & Store Checklist

1. **Google Play Store:**
   - `ACCESS_BACKGROUND_LOCATION` Prominent Disclosure popup + demo video.
   - `SCHEDULE_EXACT_ALARM` justification (avoid `USE_EXACT_ALARM`).
   - Complete **Data Safety** form (disclose location, health/medication reminders if used, crash logs, phone/email).
   - **Closed Testing Rule:** New personal Play accounts require **12 testers opted in for 14 consecutive days** before production access.
2. **Apple App Store (Phase 2):**
   - Guideline **5.1.5** (Location Services), Guideline **4.8** (**Sign in with Apple** mandatory if offering Google Sign-In).
   - Use Time-Sensitive notifications for alarms; apply for Critical Alerts strictly for emergency SOS.
3. **Privacy Laws:**
   - **India DPDP Act 2023:** Verifiable **parental consent for under-18 users**, Grievance Officer contact, Hindi/English consent notice, data deletion flow.
   - **GDPR (EU/UK) & CCPA (US):** Explicit consent for **Art. 9 health data** (medicine reminders), `GET /user/export` (portability), `DELETE /user/account` (erasure), lawful basis disclosure.
   - **COPPA (US) & GDPR-K (EU):** Age gate at signup. **MVP Recommendation:** launch with **16+/18+ self-registration** and verifiable parent-managed child profiles in Phase 2.
4. **Telecom / SMS Compliance:**
   - **India:** **TRAI DLT** entity + header + template registration before launching MSG91.
   - **US:** **Twilio A2P 10DLC** brand & campaign registration (allow 1–3 weeks lead time).
   - **EU/UK:** Country-specific alphanumeric Sender ID / regulatory bundles.
5. **Legal Disclaimers:** Explicit *"Not a substitute for 112 / 911 / 999"* and *"Medicine reminders are not medical advice"*.

---

## 10. Global ASO Keywords

- **Core Global:** `family safety app`, `private family locator`, `family check-in app`, `SOS emergency alert`, `safe zone alerts`, `shared family alarm`, `geofence alerts`, `find my phone ring`, `battery friendly location`, `mutual consent location sharing`, `ad-free family app`
- **US / UK / Europe:** `no data selling`, `private family circle`, `walk with me safety`, `elderly care alert`, `family reminder app`, `GDPR compliant family app`, `no tracking ads`
- **India:** `family tracker India`, `parents safety app`, `offline SMS SOS`, `medicine reminder family`, `senior citizen SOS`, `parivaar safety app`

---

## 11. Realistic Phased Development Roadmap

| Phase | Timeline | Scope & Deliverables |
| :--- | :--- | :--- |
| **Phase 0: Prep & Compliance** | Weeks 1–2 | UI/UX wireframes (incl. Senior Mode & progressive permissions), PostgreSQL/PostGIS setup, initiate **TRAI DLT** & **A2P 10DLC**, Google Play & Apple dev accounts, legal drafts (Privacy/ToS/DPDP). |
| **Phase 1: Core Android App** | Weeks 3–5 | Auth (Google + Phone OTP), Multi-circle `family_members`, secure 8-char invite + approval, Map pin, Active/Paused status + reason, Transparency log. |
| **Phase 2: Alarms, Safety & Senior Mode** | Weeks 6–8 | On-demand ping + OEM battery wizard, Shared alarms (`SCHEDULE_EXACT_ALARM`), Ring My Phone, 1 Safe Zone, SOS (Assisted SMS + Cloud SMS), Unplanned Stop (2-step check-in), Senior Mode, Hindi/English i18n. |
| **Phase 3: Billing & Admin/RBAC Console** | Weeks 9–11 | Play Billing + webhook idempotency, **Web Admin Console v1** (RBAC, Manual Plan Grants, User Activate/Deactivate/Remove, Family Add/Remove, Audit Logs, **Core Finance Dashboard**). |
| **Phase 4: QA, Beta & Android Launch** | Weeks 12–13 | OEM device matrix testing (Xiaomi, Samsung, Vivo, Oppo, Pixel), **14-day closed beta (12+ testers)**, Prominent Disclosure video, Play Store submission. |
| **Phase 5: iOS & Pro Expansion** | Weeks 14–18 | iOS app (Sign in with Apple, APNs fallback, CoreMotion, Time-Sensitive notifications, Apple IAP), Live Trip (*Walk With Me*), Medicine Reminders + Missed-Dose alert, 24h Guest Pass, Full Multi-Region Finance Reconciliation. |
