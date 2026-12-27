-- FinSync OS — 016: Durable Idempotency Keys & Background Job Queue Foundation (Phase 5)
-- Lightweight, Postgres-backed tables (no Redis/BullMQ needed until traffic genuinely grows).

-- 1. Durable Idempotency Keys (shared across serverless instances)
create table if not exists public.api_idempotency_keys (
  id uuid primary key default gen_random_uuid(),
  scope text not null,
  idempotency_key text not null,
  status_code integer not null default 200,
  response_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  unique (scope, idempotency_key)
);

create index if not exists api_idempotency_expires_idx
  on public.api_idempotency_keys (expires_at);

alter table public.api_idempotency_keys enable row level security;
grant all on table public.api_idempotency_keys to service_role;
revoke all on table public.api_idempotency_keys from anon, authenticated;

-- 2. Durable Background Job Queue (for bulk Excel imports, SMTP emails, WhatsApp, PDF generation)
create table if not exists public.background_jobs (
  id uuid primary key default gen_random_uuid(),
  job_type text not null check (job_type in ('bulk_excel_import', 'send_email', 'whatsapp_dispatch', 'generate_pdf')),
  idempotency_key text,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'PENDING' check (status in ('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED', 'DEAD')),
  attempts integer not null default 0,
  max_attempts integer not null default 3,
  run_after timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists background_jobs_idemp_uidx
  on public.background_jobs (job_type, idempotency_key)
  where idempotency_key is not null;

create index if not exists background_jobs_poll_idx
  on public.background_jobs (status, run_after asc)
  where status in ('PENDING', 'FAILED');

drop trigger if exists trg_background_jobs_touch on public.background_jobs;
create trigger trg_background_jobs_touch before update on public.background_jobs
  for each row execute function public.touch_updated_at();

alter table public.background_jobs enable row level security;
grant all on table public.background_jobs to service_role;
revoke all on table public.background_jobs from anon, authenticated;
