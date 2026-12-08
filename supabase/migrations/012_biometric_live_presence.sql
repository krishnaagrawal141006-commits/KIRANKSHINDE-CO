-- FinSync OS — 012: Biometric (Thumbprint / RFID Card) Attendance & Real-Time Online/Login/Logout Presence

-- 1. Biometric Machine ID & Real-Time Presence columns on employees
alter table public.employees add column if not exists biometric_user_id text;
alter table public.employees add column if not exists is_online boolean not null default false;
alter table public.employees add column if not exists last_login_at timestamptz;
alter table public.employees add column if not exists last_logout_at timestamptz;
alter table public.employees add column if not exists last_seen_at timestamptz;

create unique index if not exists employees_biometric_uid_idx
  on public.employees (biometric_user_id)
  where biometric_user_id is not null and biometric_user_id <> '';

-- 2. Every Single Tap / Punch Log (Thumbprint, RFID Card, Portal Login/Logout, Bank Audit)
create table if not exists public.biometric_punches (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  biometric_user_id text,
  punch_direction text not null check (punch_direction in ('IN', 'OUT')),
  source text not null default 'BIOMETRIC_THUMB'
    check (source in ('BIOMETRIC_THUMB', 'RFID_CARD', 'PORTAL_LOGIN', 'PORTAL_LOGOUT', 'BANK_AUDIT_OTP')),
  device_name text default 'Office Biometric Machine',
  punched_at timestamptz not null default now(),
  work_date date not null default current_date,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists biometric_punches_emp_date_idx
  on public.biometric_punches (employee_id, work_date desc, punched_at desc);

alter table public.biometric_punches enable row level security;
grant all on table public.biometric_punches to service_role;
grant select on table public.biometric_punches to authenticated;

drop policy if exists "Authenticated can read biometric_punches" on public.biometric_punches;
create policy "Authenticated can read biometric_punches"
  on public.biometric_punches for select to authenticated
  using (true);

