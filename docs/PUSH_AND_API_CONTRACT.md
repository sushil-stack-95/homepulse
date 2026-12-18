# HomePulse — API Envelope & Push Payload Contract

This contract locks exact JSON envelopes, error codes, and FCM/APNs data payloads shared across **NestJS Backend**, **Flutter Mobile**, and **Next.js Admin Console**.

---

## 1. Standard REST API Response Envelope

### Success
```json
{
  "data": { },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 145
  }
}
```
*(Omit `meta` for non-paginated single-item responses.)*

### Error
```json
{
  "error": {
    "code": "FORBIDDEN_PERMISSION",
    "message": "Missing required permission: finance:view_dashboard",
    "details": null
  },
  "timestamp": "2026-12-19T02:15:00.000Z",
  "path": "/v1/admin/finance/summary"
}
```

### Standard Error Codes
- `UNAUTHORIZED` (401) — missing/expired/revoked JWT
- `FORBIDDEN_PERMISSION` (403) — RBAC permission denied
- `FORBIDDEN_NO_LIVE_GPS` (403) — hard privacy block (`location:live_gps_view` denied to all admins)
- `CONFLICT_PAID_SUB` (409) — manual plan grant conflicts with active paid store subscription
- `APPROVAL_REQUIRED` (202) — action queued in `admin_approval_requests` (maker-checker)
- `OWNER_TRANSFER_REQUIRED` (409) — cannot remove/deactivate `family_owner` with active members
- `ACTIVE_SOS_WARNING` (409) — confirmation flag required because user has active SOS
- `SEAT_LIMIT_REACHED` (409) — family has reached `seat_limit`
- `USER_PAUSED` (200/422) — location ping blocked because target user paused sharing (returns reason + `paused_until`)
- `COOLDOWN_ACTIVE` (429) — 30s ping cooldown or alarm rate limit hit
- `KILL_SWITCH_ACTIVE` (503) — country SMS / feature disabled via `feature_flags`

---

## 2. Standard Headers
- `Authorization: Bearer <access_token>` (consumer & admin use **different secrets & audiences**)
- `Idempotency-Key: <uuid-v4>` (required on `POST /v1/sos/trigger`, `POST /v1/alarms`, billing verifications, plan grants, refunds)
- `X-Client-Platform: android | ios | admin-web`

---

## 3. FCM / APNs Data-Only Push Payload Contract

Every silent/data push carries a `type` discriminator and UTC `sent_at`:

| `type` | Priority | Payload Keys | Mobile Action |
| :--- | :--- | :--- | :--- |
| `LOCATION_PING` | `high` | `request_id`, `requester_name`, `family_id`, `sent_at` | One-shot GPS fetch → `POST /v1/location/update` |
| `SHARED_ALARM` | `high` | `alarm_id`, `family_id`, `message`, `is_loud`, `location_label`, `lat`, `lng`, `sent_at` | Show local alarm ring + Done / 10m Snooze |
| `SOS_ALERT` | `high` | `incident_id`, `family_id`, `triggered_by_name`, `lat`, `lng`, `sent_at` | Siren push alert + open SOS incident screen |
| `SOS_RESOLVED` | `normal` | `incident_id`, `resolved_by_name`, `sent_at` | Dismiss active siren banner |
| `FORCE_LOGOUT_WIPE` | `high` | `reason` (`deactivated`/`suspended`/`removed`), `family_id` (optional), `sent_at` | Wipe local Drift family cache & tokens immediately |
| `PLAN_UPDATED` | `normal` | `family_id`, `plan_tier`, `plan_source`, `plan_expires_at`, `sent_at` | Refresh local plan display badge |
