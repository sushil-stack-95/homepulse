# HomePulse

Privacy-first, ad-free, battery-friendly **Family Safety, Shared Alarms, Admin RBAC & Finance Platform**.

## Workspace Layout

| Path | Description |
| :--- | :--- |
| [HomePulse_PRD_v2.md](file:///c:/Project/My%20Space/Projects/HomePulse/HomePulse_PRD_v2.md) | Complete Product Requirements Document v2.0 |
| [HomePulse_Admin_RBAC_Finance_Spec.md](file:///c:/Project/My%20Space/Projects/HomePulse/HomePulse_Admin_RBAC_Finance_Spec.md) | Admin Console, RBAC, User/Family Ops & Finance Dashboard Spec |
| [ARCHITECTURE_AND_PROJECT_STRUCTURE.md](file:///c:/Project/My%20Space/Projects/HomePulse/ARCHITECTURE_AND_PROJECT_STRUCTURE.md) | Monorepo layout, SMS adapter, Readiness Score & OEM test matrix |
| [docs/PUSH_AND_API_CONTRACT.md](file:///c:/Project/My%20Space/Projects/HomePulse/docs/PUSH_AND_API_CONTRACT.md) | REST JSON envelope, error codes & FCM/APNs push payload contract |
| `database/migrations/001_initial_schema.sql` | PostgreSQL 16 + PostGIS schema (31 tables, partitions, append-only audit trigger) |
| `database/seeds/001_rbac_and_flags_seed.sql` | Idempotent seed for 6 admin roles, 26 permissions & 7 kill-switch flags |
| `infra/docker-compose.yml` | Local PostgreSQL 16 + PostGIS + Redis 7 (auto-applies migration & seed) |
| `apps/backend/` | **NestJS (TypeScript)** Consumer, Admin, RBAC & Finance API + Swagger (`/docs`) |
| `apps/admin-web/` | **Next.js 14 (TypeScript + Tailwind)** Admin & Finance Web Console |

---

## Quick Start (Local Dev)

### 1. Environment
```powershell
Copy-Item .env.example .env
# Edit .env with strong CONSUMER_JWT_SECRET, ADMIN_JWT_SECRET, ENCRYPTION_KEY_HEX, BOOTSTRAP_ADMIN_PASSWORD
```

### 2. Start PostgreSQL 16 + PostGIS + Redis 7
Start **Docker Desktop**, then run:
```powershell
docker compose -f infra/docker-compose.yml up -d
```
*(First boot automatically executes `001_initial_schema.sql` and `001_rbac_and_flags_seed.sql`.)*

### 3. Bootstrap First `super_admin` (with TOTP MFA)
```powershell
cd apps/backend
npm run bootstrap:admin
```
Save/scan the printed `OTPAuth URI` in Google Authenticator / Authy.

### 4. Run NestJS Backend API
```powershell
cd apps/backend
npm run start:dev
```
- API: `http://localhost:4000`
- Health Check: `http://localhost:4000/v1/health`
- Swagger / OpenAPI Docs: `http://localhost:4000/docs`

### 5. Run Next.js Admin & Finance Console
```powershell
cd apps/admin-web
npm run dev
```
- Admin Portal: `http://localhost:3000` (sign in with bootstrapped email, password & 6-digit TOTP code)

### 6. Build & Test Backend
```powershell
cd apps/backend
npm run build
npm test
```

---

## Security Highlights
- **Zero Admin Spying:** `location:live_gps_view` is permanently unmapped and hard-blocked in `PermissionsGuard`.
- **Token Isolation:** Consumer (`homepulse-app`) and Admin (`homepulse-admin`) JWTs use completely separate signing secrets and audiences.
- **Append-Only Audit Trail:** `admin_audit_logs` rejects `UPDATE`/`DELETE` via PostgreSQL trigger.
- **Maker-Checker:** DB-level `CHECK (approved_by IS NULL OR approved_by <> requested_by)` enforces dual sign-off on high-value refunds, Pro grants > 90 days, large SMS credits, and GDPR hard purges.
- **Ad-Free & Idempotent:** `Idempotency-Key` protection on SOS/alarms and fair-use Cloud SMS caps.
