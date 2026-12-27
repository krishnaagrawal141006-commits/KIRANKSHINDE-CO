# Phase 2, 4 & 5 — Performance, Reliability & Scaling Guide

Right-sized architecture guide for **CA Kiran K. Shinde & Co. (FinSync OS)** without unnecessary infrastructure bloat.

---

## Phase 2 — FAST (What's Implemented vs Deferred)

| Item | Status | Notes |
| --- | --- | --- |
| **Caching (Redis/KV vs HTTP ETag)** | ✅ ETag/304 Implemented | `GET /api/public-config`, `GET /api/pms?action=bootstrap`, `GET /api/admin/list-tasks`, `GET /api/admin/invoice`, and `GET /api/admin/deadlines` return weak `ETag` headers and `304 Not Modified`. **Redis/KV deferred:** add **Upstash Redis** only if concurrent users > 100 or DB CPU exceeds 60% persistently. |
| **Debounced Search** | ✅ Implemented | 180ms debounce added to search inputs in `admin/finsync-pms.js`, `admin/admin.js`, `admin/gst-reconciliation.js`, and `employee/employee.js`. |
| **Image Lazy Loading** | ✅ Implemented | Below-the-fold images use `loading="lazy" decoding="async"`; hero & navbar logo stay eager with explicit dimensions. |
| **WebP Conversion** | ✅ Implemented | Heavy local assets in `assets/` converted to `.webp` (`17.02 MB → 1.06 MB`, **93.8% smaller**), keeping original `.png`/`.jpg` as fallback. Public `index.html` already serves Cloudinary `f_auto,q_auto` (auto WebP/AVIF). |
| **API Pagination** | ✅ Implemented | `?page=&limit=` (default 50, max 200) supported on `api/admin/list-tasks.js`, `api/admin/invoice.js`, `api/tally.js` (`queue` GET), and optionally `api/pms.js?action=bootstrap`. |
| **N+1 Queries** | ✅ Fixed / Audited | `handleBootstrap` and `list-tasks` execute parallel batched fetches (`Promise.all`) with Map joins; `bulk-import-excel` and `sync-upcoming-due-alerts` use chunked batch inserts (50 rows/call). |
| **Brotli Compression** | ✅ Native on Vercel | Vercel Edge automatically compresses static assets and serverless JSON responses with Brotli (`content-encoding: br`) when the browser supports it. |

---

## Phase 4 — RELIABLE

- **Structured JSON Logging & Trace Propagation:** [api/_observability.js](../api/_observability.js) emits single-line JSON logs (`ts`, `level`, `route`, `action`, `requestId`, `traceId`, `role`, `status`, `durationMs`, `p95Ms`) and attaches `X-Request-Id` / `X-Trace-Id` headers. Never logs secrets, tokens, OTPs, emails, phones, or raw request bodies.
- **OpenTelemetry Hook:** Incoming W3C `traceparent` headers are parsed and propagated; when you need full distributed tracing later, forward logs via Vercel Log Drains (Axiom / Better Stack / Honeycomb) with zero handler rewrites.
- **Explicit Timeouts & Resilience:** `fetchWithTimeout` (6–10s) prevents hung serverless invocations; `callWithResilience` adds exponential backoff retries + circuit breaker (opens after 5 consecutive failures for 30s) around OneDrive token refresh and Groq API calls.
- **Automated Rollback Verification:** Run `SITE_URL=https://cakiran.co.in npm run verify:deploy` right after every production deploy. If it exits non-zero, immediately promote the previous known-good deployment in Vercel Dashboard → Deployments → **Instant Rollback**.
- **p95 Latency Monitoring:** Each API logs rolling in-memory `p95Ms` (last 200 requests per warm instance). Pair with Vercel Speed Insights / Log Drain for cross-instance dashboards.

---

## Phase 5 — SCALABLE (Lightweight Foundations & Growth Triggers)

### Statelessness Audit
- **Stateless:** JWT verification, Supabase Postgres/Storage, OneDrive uploads, ETag generation, and API idempotency via [016_idempotency_and_scaling_prep.sql](../supabase/migrations/016_idempotency_and_scaling_prep.sql).
- **Instance-local (acceptable at CA-firm scale):** In-memory rate limits (`globalThis.__ksRateBuckets`, `globalThis.__ksReviewRate`), rolling p95 samples, and circuit breaker counters. **Upgrade trigger:** move rate limits & circuit state to **Upstash Redis** once you see multi-region abuse or > 50k API req/day.

### Heavy Work → Durable Job Queue
Already prepared in [016_idempotency_and_scaling_prep.sql](../supabase/migrations/016_idempotency_and_scaling_prep.sql) (`public.background_jobs`):
- **Move first when needed:** Bulk Excel imports (> 200 rows), batch SMTP invoice emails, WhatsApp dispatches (already queued in `tally_sync_queue`), and server-side PDF rendering.
- **Recommended worker pattern:** Vercel Cron or a small worker script claiming `status = 'PENDING' AND run_after <= now()` with `attempts < max_attempts` and exponential backoff.

### Horizontal Scaling & Load Balancing Triggers

| Metric | Action |
| --- | --- |
| **> 12 serverless functions needed** | Upgrade Vercel Hobby → **Pro** (or consolidate routes behind `api/pms.js`). |
| **> 10s function timeouts on bulk imports/SMTP** | Move heavy work to `background_jobs` worker + upgrade to Vercel Pro (60s–300s timeout). |
| **> 80% Supabase DB CPU or > 500 MB DB** | Upgrade Supabase Free → **Pro** (8 GB+, daily backups, PITR, PgBouncer pooler). |
| **> 100 concurrent active staff/clients** | Add **Upstash Redis** for shared rate limiting + hot read caching (`tasks_master`, `ods_workflow_templates`). |
| **Global multi-region traffic** | Vercel Edge CDN already load-balances globally; use Supabase read replicas only if read latency outside Mumbai (`ap-south-1`) matters. |
