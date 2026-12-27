# Operations, SLO, Error Budget, RTO/RPO & Key Rotation Guide

Right-sized operational baseline for **CA Kiran K. Shinde & Co. (FinSync OS)** running on **Vercel (Static + ≤12 Serverless Functions)**, **Supabase (Postgres/Auth/Storage)**, **OneDrive Vault**, and local **Tally/Biometric connectors**.

---

## 1. Service Level Objectives (SLOs) & Error Budget

| Surface | Availability SLO | Latency Target (p95) | Monthly Error Budget (30 days) |
| --- | --- | --- | --- |
| Public Website (`cakiran.co.in`, SEO pages) | **99.9%** | < 600 ms TTFB | ~43 min downtime |
| Client Portal (`portal/upload.html`, `documents.html`) | **99.5%** | < 1.5 s API | ~3.6 hr downtime |
| Internal PMS & Billing API (`/api/pms`, `/api/tally`, `/api/admin/*`) | **99.5%** | < 1.2 s API (`304` < 200 ms) | ~3.6 hr downtime |
| Office Connectors (Tally + Biometric + WhatsApp Bot) | Best-effort (LAN/PC) | < 60 s sync lag | Alert if heartbeat > 5 min during office hours |

**Error Budget Policy:**
- **> 50% budget remaining:** Normal feature releases allowed.
- **25%–50% remaining:** Prioritize reliability fixes and monitor Supabase/Vercel logs before shipping UI changes.
- **< 25% remaining:** Freeze non-urgent features until root cause is fixed and covered by a regression test.

---

## 2. Recovery Targets (RTO & RPO)

| Scenario | RPO (Max Data Loss) | RTO (Max Recovery Time) | Recovery Method |
| --- | --- | --- | --- |
| Bad Frontend/API Deploy | 0 | **≤ 5 minutes** | Vercel Instant Rollback to previous immutable deployment |
| Accidental Row Delete / Bad Migration | **≤ 24 hours** (≤ 5 min if Supabase PITR enabled) | **≤ 1 hour** | Restore from Supabase daily backup / PITR |
| OneDrive Credential Expiry | 0 (files stay in browser/OneDrive) | **≤ 30 minutes** | Refresh Microsoft Graph `ONEDRIVE_REFRESH_TOKEN` in Vercel |
| Office PC / Connector Failure | 0 (jobs queued in `tally_sync_queue`) | **≤ 2 hours** | Restart Electron app or run connector on backup office PC |

**Monthly DR Drill (15 min):**
1. Verify latest Supabase automated backup completed in Dashboard → Database → Backups.
2. Confirm Vercel Production + Preview rollback target is green.
3. Run `npm run security:scan` and `npm test` before major releases.

---

## 3. Blue-Green Deployment (Vercel Native)

Do **not** maintain separate duplicate infrastructure for blue-green deploys. Vercel provides this natively:
1. Push branch / PR → Vercel builds an **immutable Preview URL** (Green).
2. Smoke-test critical flows on Preview (`/`, `/pay`, `/admin/`, `/portal/upload.html`).
3. Merge to `main` → atomic production alias swap (zero downtime).
4. If any issue appears → Vercel Dashboard → Deployments → **Promote / Instant Rollback** to the prior known-good deployment.

---

## 4. Zero-Downtime Secret & Signing Key Rotation

`api/pms.js` uses a two-key HMAC ring so tokens remain valid across rotations:
- `APP_SIGNING_SECRET_CURRENT` — used to sign new tokens and verify existing ones.
- `APP_SIGNING_SECRET_PREVIOUS` — accepted for verification only during the transition window.

**Rotation Runbook (every 90 days or immediately after a leak):**
1. Generate a new 32-byte secret: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
2. Move the old `APP_SIGNING_SECRET_CURRENT` value into `APP_SIGNING_SECRET_PREVIOUS`.
3. Set the new secret as `APP_SIGNING_SECRET_CURRENT` in Vercel Production and redeploy.
4. After 24 hours (longer than max 2h portal token TTL and 15m OTP approval TTL), remove `APP_SIGNING_SECRET_PREVIOUS`.

Also rotate `TALLY_BRIDGE_TOKEN` in Vercel and office connectors together, and revoke the legacy `sk-nry--...` NaraRouter key (which existed in historical commit `4368627`) inside your NaraRouter dashboard.

---

## 5. Passkeys / MFA Setup (Supabase Auth)

For CA Firm scale, enable **Supabase Auth MFA (TOTP + WebAuthn/Passkeys when enabled on your project)** directly in Supabase Dashboard → Authentication → Providers / MFA:
1. Enforce MFA/TOTP for Admin emails (`info@cakiran.co.in`, `kirankshinde@cakiran.co.in`).
2. Configure custom domain RP ID (`cakiran.co.in`) with HTTPS before enrolling WebAuthn Passkeys.
3. Never build custom unverified WebAuthn challenge storage on Vercel Hobby serverless.

---

## 6. Database `EXPLAIN ANALYZE` Diagnostics

Run these in **Supabase SQL Editor** after applying [014_performance_indexes.sql](../supabase/migrations/014_performance_indexes.sql):

```sql
EXPLAIN ANALYZE
SELECT id, client_id, task_master_id, status, due_date, billing_status
FROM public.client_tasks
WHERE status <> 'Completed'
ORDER BY due_date ASC
LIMIT 100;

EXPLAIN ANALYZE
SELECT *
FROM public.tally_sync_queue
WHERE status = 'PENDING' AND source_type <> 'whatsapp'
ORDER BY created_at ASC
LIMIT 20;

EXPLAIN ANALYZE
SELECT id, client_id, settlement_status, total, created_at
FROM public.invoices
WHERE billing_entity_id IS NOT NULL
ORDER BY created_at DESC
LIMIT 100;
```

Look for `Index Scan` / `Bitmap Index Scan` rather than `Seq Scan` once tables exceed a few thousand rows.

---

## 7. Required Production Environment Variables

- **Supabase:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ADMIN_EMAILS`
- **Signing & Cron:** `APP_SIGNING_SECRET_CURRENT`, `APP_SIGNING_SECRET_PREVIOUS` (during rotation), `CRON_SECRET`, `TALLY_BRIDGE_TOKEN`
- **Email/OTP:** `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `COMMON_MAILBOX_EMAIL`
- **OneDrive Vault:** `ONEDRIVE_CLIENT_ID`, `ONEDRIVE_CLIENT_SECRET`, `ONEDRIVE_REFRESH_TOKEN`, `ONEDRIVE_ROOT_FOLDER`
- **Optional Security/AI:** `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `GROQ_API_KEY`, `NARAROUTER_API_KEY` (desktop app), `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_UPLOAD_PRESET`

---

## 8. Intentionally Skipped (Avoid Over-Engineering)

- **CQRS / Database Sharding / Distributed Locks (Redis/Redlock):** Single Supabase Postgres handles tens of staff and thousands of CA clients easily using existing unique constraints (`client_tasks_template_period_uidx`, etc.).
- **Container Image Signing:** Repo deploys static files + Vercel serverless functions (no Dockerfiles). Use Windows Authenticode code signing when distributing `tally-desktop-app` `.exe` externally.
- **Custom WebSocket Server / Separate API Gateway:** Supabase Realtime handles live broadcasts and Vercel Edge (`vercel.json`) acts as the gateway.
- **Heavy ClamAV Daemon:** Replaced with strict extension allowlist, double-extension blocking, magic-byte PE/ELF/HTML/SVG/PDF inspection, and size caps. Connect an external AV API webhook later only if client volume justifies it.
