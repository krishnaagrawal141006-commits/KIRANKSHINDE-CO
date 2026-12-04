-- FinSync OS — 011: Employee HR, Bank Audit Attendance, 5-Star Rating, Overtime & Salary Slip

-- 1. HR & Salary config on employees
alter table public.employees add column if not exists base_salary numeric(12,2) not null default 0;
alter table public.employees add column if not exists standard_daily_hours numeric(4,2) not null default 8;
alter table public.employees add column if not exists overtime_rate_per_hour numeric(10,2) not null default 0;

-- 2. Daily & Bank Audit Attendance Logs
create table if not exists public.employee_attendance (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  work_date date not null default current_date,
  attendance_type text not null default 'OFFICE'
    check (attendance_type in ('OFFICE', 'BANK_AUDIT', 'HALF_DAY', 'LEAVE')),
  bank_or_client_name text,
  otp_verified boolean not null default false,
  otp_id uuid references public.otp_verifications(id) on delete set null,
  check_in_at timestamptz not null default now(),
  check_out_at timestamptz,
  total_minutes integer not null default 0,
  overtime_minutes integer not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  unique (employee_id, work_date, attendance_type)
);

create index if not exists employee_attendance_emp_date_idx
  on public.employee_attendance (employee_id, work_date desc);

alter table public.employee_attendance enable row level security;
grant all on table public.employee_attendance to service_role;
grant select, insert, update on table public.employee_attendance to authenticated;

drop policy if exists "Authenticated can read employee_attendance" on public.employee_attendance;
create policy "Authenticated can read employee_attendance"
  on public.employee_attendance for select to authenticated
  using (true);

-- 3. Monthly CA 5-Star Rating, Incentive, Overtime & Salary Slips
create table if not exists public.employee_monthly_reviews (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  month_key text not null, -- YYYY-MM
  rating_stars integer not null default 0 check (rating_stars between 0 and 5),
  rating_remark text,
  total_hours numeric(8,2) not null default 0,
  overtime_hours numeric(8,2) not null default 0,
  attendance_days integer not null default 0,
  bank_audit_days integer not null default 0,
  tasks_completed integer not null default 0,
  avg_completion_minutes numeric(8,2) not null default 0,
  base_salary numeric(12,2) not null default 0,
  overtime_pay numeric(12,2) not null default 0,
  incentive_amount numeric(12,2) not null default 0,
  deductions numeric(12,2) not null default 0,
  net_salary numeric(12,2) not null default 0,
  slip_status text not null default 'DRAFT' check (slip_status in ('DRAFT', 'PUBLISHED')),
  rated_by uuid,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, month_key)
);

create index if not exists employee_monthly_reviews_month_idx
  on public.employee_monthly_reviews (month_key desc, employee_id);

alter table public.employee_monthly_reviews enable row level security;
grant all on table public.employee_monthly_reviews to service_role;
grant select on table public.employee_monthly_reviews to authenticated;

drop policy if exists "Authenticated can read employee_monthly_reviews" on public.employee_monthly_reviews;
create policy "Authenticated can read employee_monthly_reviews"
  on public.employee_monthly_reviews for select to authenticated
  using (true);

