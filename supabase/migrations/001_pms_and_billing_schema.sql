-- FinSync OS — Kiran K. Shinde & Co. PMS & Multi-Entity Billing Schema
-- Safe additive migration preserving existing website/Tally tables and columns.

create extension if not exists pgcrypto;

-- 1. Extend existing employees table for Disable-Never-Delete + Exit tracking
alter table public.employees add column if not exists is_active boolean not null default true;
alter table public.employees add column if not exists exit_date date;
alter table public.employees add column if not exists phone text;

-- Ensure clients supports email, state code (for CGST+SGST vs IGST), and pause tracking
alter table public.clients add column if not exists email text;
alter table public.clients add column if not exists state_code text not null default '27';
alter table public.clients add column if not exists is_active boolean not null default true;
alter table public.clients add column if not exists paused_reason text;

-- 2. Master Service & SOP Catalog (153 tasks / 498 SOP steps)
create table if not exists public.tasks_master (
  id integer primary key,
  name text not null,
  department_id integer not null,
  department_name text not null,
  is_recurring boolean not null default false,
  frequency text check (frequency is null or frequency in ('monthly', 'quarterly', 'yearly')),
  hsn_sac text not null default '998232',
  udin_required boolean not null default false,
  is_active boolean not null default true,
  is_legacy_tax boolean not null default false,
  sop_steps jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tasks_master_recurring_freq_chk check (
    (is_recurring = false and frequency is null)
    or (is_recurring = true and frequency in ('monthly', 'quarterly', 'yearly'))
  )
);

create index if not exists tasks_master_dept_idx on public.tasks_master (department_id, is_active);

-- 3. Persistent Recurrence Templates (always holds current assignee_id)
create table if not exists public.recurrence_templates (
  id uuid primary key default gen_random_uuid(),
  client_id text not null references public.clients(id) on delete cascade,
  task_master_id integer not null references public.tasks_master(id) on delete restrict,
  assignee_id uuid references public.employees(id) on delete set null,
  frequency text not null check (frequency in ('monthly', 'quarterly', 'yearly')),
  next_run_date date not null default current_date,
  last_generated_period text,
  is_active boolean not null default true,
  paused_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recurrence_templates_unique unique (client_id, task_master_id, frequency)
);

create index if not exists recurrence_templates_due_idx
  on public.recurrence_templates (is_active, next_run_date)
  where is_active = true;

-- 4. Single-Task Engagement Board (1 main task per engagement, no sub-task clutter)
create table if not exists public.client_tasks (
  id uuid primary key default gen_random_uuid(),
  client_id text not null references public.clients(id) on delete cascade,
  task_master_id integer not null references public.tasks_master(id) on delete restrict,
  assignee_id uuid references public.employees(id) on delete set null,
  status text not null default 'On Board' check (
    status in (
      'On Board',
      'Pending',
      'In Process',
      'Pending with Employee',
      'Rechecking',
      'Pending from Client',
      'Pending from Department',
      'Pending for Approval',
      'Completed'
    )
  ),
  due_date date,
  period_label text,
  billing_status text not null default 'unbilled' check (
    billing_status in ('unbilled', 'proforma', 'billed', 'na')
  ),
  time_spent_minutes integer not null default 0 check (time_spent_minutes >= 0),
  latest_remark text,
  recurrence_template_id uuid references public.recurrence_templates(id) on delete set null,
  udin_number text,
  gcal_event_id text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists client_tasks_status_billing_idx
  on public.client_tasks (status, billing_status, assignee_id, due_date);

create unique index if not exists client_tasks_template_period_uidx
  on public.client_tasks (recurrence_template_id, period_label)
  where recurrence_template_id is not null and period_label is not null;

-- 5. Append-Only Task Logs (Time Spent + Mandatory Remark)
create table if not exists public.task_logs (
  id uuid primary key default gen_random_uuid(),
  client_task_id uuid not null references public.client_tasks(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  status text not null check (
    status in (
      'On Board',
      'Pending',
      'In Process',
      'Pending with Employee',
      'Rechecking',
      'Pending from Client',
      'Pending from Department',
      'Pending for Approval',
      'Completed'
    )
  ),
  time_spent_minutes integer not null check (time_spent_minutes > 0),
  remark text not null check (length(trim(remark)) > 0),
  created_at timestamptz not null default now()
);

create index if not exists task_logs_task_created_idx
  on public.task_logs (client_task_id, created_at desc);

-- 6. Multi-Entity Billing Profiles & Separate Sequential Numbering
create table if not exists public.billing_entities (
  id text primary key,
  name text not null,
  prefix text not null unique,
  gst_enabled boolean not null default false,
  gstin text,
  state_code text not null default '27',
  "default" boolean not null default false,
  upi_id text,
  bank_details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.billing_sequences (
  billing_entity_id text not null references public.billing_entities(id) on delete cascade,
  invoice_type text not null check (invoice_type in ('proforma', 'final')),
  fy_code text not null,
  last_number integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (billing_entity_id, invoice_type, fy_code)
);

-- 7. Upgrade existing invoices table cleanly for Proforma/Final + Multi-Entity + GST + OTP Settlement
alter table public.invoices add column if not exists invoice_type text not null default 'final' check (invoice_type in ('proforma', 'final'));
alter table public.invoices add column if not exists invoice_number text;
alter table public.invoices add column if not exists billing_entity_id text references public.billing_entities(id) on delete restrict;
alter table public.invoices add column if not exists task_ids jsonb not null default '[]'::jsonb;
alter table public.invoices add column if not exists line_items jsonb not null default '[]'::jsonb;
alter table public.invoices add column if not exists gst_mode text not null default 'none' check (gst_mode in ('none', 'cgst_sgst', 'igst'));
alter table public.invoices add column if not exists subtotal numeric(12,2) not null default 0;
alter table public.invoices add column if not exists cgst numeric(12,2) not null default 0;
alter table public.invoices add column if not exists sgst numeric(12,2) not null default 0;
alter table public.invoices add column if not exists igst numeric(12,2) not null default 0;
alter table public.invoices add column if not exists total numeric(12,2) not null default 0;
alter table public.invoices add column if not exists settlement_status text not null default 'unpaid' check (settlement_status in ('unpaid', 'settled'));
alter table public.invoices add column if not exists settled_at timestamptz;
alter table public.invoices add column if not exists payment_mode text;
alter table public.invoices add column if not exists payment_reference text;
alter table public.invoices add column if not exists otp_verified boolean not null default false;
alter table public.invoices add column if not exists parent_proforma_id text;
alter table public.invoices add column if not exists updated_at timestamptz not null default now();

create unique index if not exists invoices_invoice_number_uidx
  on public.invoices (invoice_number)
  where invoice_number is not null;

-- 8. Common info@ Email OTP Verifications Table (service_role only)
create table if not exists public.otp_verifications (
  id uuid primary key default gen_random_uuid(),
  purpose text not null,
  target_id text not null,
  target_email text not null,
  otp_hash text not null,
  payload jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists otp_verifications_lookup_idx
  on public.otp_verifications (purpose, target_id, created_at desc);

-- 9. Helper Trigger & Business-Logic RPCs
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_tasks_master_touch on public.tasks_master;
create trigger trg_tasks_master_touch before update on public.tasks_master
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_recurrence_templates_touch on public.recurrence_templates;
create trigger trg_recurrence_templates_touch before update on public.recurrence_templates
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_client_tasks_touch on public.client_tasks;
create trigger trg_client_tasks_touch before update on public.client_tasks
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_invoices_touch on public.invoices;
create trigger trg_invoices_touch before update on public.invoices
  for each row execute function public.touch_updated_at();

-- Atomic Indian FY helper & per-entity sequential invoice generator (KKS vs SA vs KS)
create or replace function public.current_indian_fy(p_date date default current_date)
returns text
language plpgsql
immutable
as $$
declare
  yr integer := extract(year from p_date)::integer;
  mo integer := extract(month from p_date)::integer;
  start_yr integer;
begin
  if mo >= 4 then
    start_yr := yr;
  else
    start_yr := yr - 1;
  end if;
  return lpad((start_yr % 100)::text, 2, '0') || '-' || lpad(((start_yr + 1) % 100)::text, 2, '0');
end;
$$;

create or replace function public.next_invoice_number(
  p_billing_entity_id text,
  p_invoice_type text default 'final',
  p_fy_code text default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prefix text;
  v_fy text := coalesce(nullif(trim(p_fy_code), ''), public.current_indian_fy(current_date));
  v_next integer;
begin
  if p_invoice_type not in ('proforma', 'final') then
    raise exception 'Invalid invoice_type: %', p_invoice_type;
  end if;

  select prefix into v_prefix from public.billing_entities where id = p_billing_entity_id;
  if v_prefix is null then
    raise exception 'Unknown billing_entity_id: %', p_billing_entity_id;
  end if;

  insert into public.billing_sequences (billing_entity_id, invoice_type, fy_code, last_number)
  values (p_billing_entity_id, p_invoice_type, v_fy, 1)
  on conflict (billing_entity_id, invoice_type, fy_code)
  do update set
    last_number = public.billing_sequences.last_number + 1,
    updated_at = now()
  returning last_number into v_next;

  if p_invoice_type = 'proforma' then
    return 'PRO-' || v_prefix || '/' || v_fy || '/' || lpad(v_next::text, 4, '0');
  end if;
  return v_prefix || '/' || v_fy || '/' || lpad(v_next::text, 4, '0');
end;
$$;

-- Atomic status change + mandatory time_spent & remark logger
create or replace function public.log_client_task_progress(
  p_client_task_id uuid,
  p_user_id uuid,
  p_status text,
  p_time_spent_minutes integer,
  p_remark text
)
returns public.client_tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task public.client_tasks;
  v_remark text := trim(coalesce(p_remark, ''));
begin
  if p_time_spent_minutes is null or p_time_spent_minutes <= 0 then
    raise exception 'time_spent_minutes must be greater than 0';
  end if;
  if length(v_remark) = 0 then
    raise exception 'A work remark is mandatory before updating task progress';
  end if;

  insert into public.task_logs (client_task_id, user_id, status, time_spent_minutes, remark)
  values (p_client_task_id, p_user_id, p_status, p_time_spent_minutes, v_remark);

  update public.client_tasks
  set
    status = p_status,
    time_spent_minutes = time_spent_minutes + p_time_spent_minutes,
    latest_remark = v_remark,
    completed_at = case
      when p_status = 'Completed' and completed_at is null then now()
      when p_status <> 'Completed' then null
      else completed_at
    end
  where id = p_client_task_id
  returning * into v_task;

  if not found then
    raise exception 'client_task % not found', p_client_task_id;
  end if;

  return v_task;
end;
$$;

-- Persistent single-task reassignment (active engagement + recurrence template)
create or replace function public.reassign_client_task(
  p_client_task_id uuid,
  p_new_assignee_id uuid
)
returns public.client_tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task public.client_tasks;
begin
  update public.client_tasks
  set assignee_id = p_new_assignee_id
  where id = p_client_task_id
  returning * into v_task;

  if not found then
    raise exception 'client_task % not found', p_client_task_id;
  end if;

  if v_task.recurrence_template_id is not null then
    update public.recurrence_templates
    set assignee_id = p_new_assignee_id
    where id = v_task.recurrence_template_id;
  end if;

  return v_task;
end;
$$;

-- Disable exited employee & atomically transfer active tasks + recurrence templates
create or replace function public.disable_employee_and_reassign(
  p_exited_employee_id uuid,
  p_replacement_employee_id uuid,
  p_exit_date date default current_date
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tasks_moved integer := 0;
  v_templates_moved integer := 0;
begin
  if p_exited_employee_id = p_replacement_employee_id then
    raise exception 'Replacement employee must be different from exited employee';
  end if;

  update public.employees
  set
    is_active = false,
    status = 'Exited',
    exit_date = coalesce(p_exit_date, current_date)
  where id = p_exited_employee_id;

  update public.client_tasks
  set assignee_id = p_replacement_employee_id
  where assignee_id = p_exited_employee_id
    and status <> 'Completed';
  get diagnostics v_tasks_moved = row_count;

  update public.recurrence_templates
  set assignee_id = p_replacement_employee_id
  where assignee_id = p_exited_employee_id
    and is_active = true;
  get diagnostics v_templates_moved = row_count;

  return jsonb_build_object(
    'exitedEmployeeId', p_exited_employee_id,
    'replacementEmployeeId', p_replacement_employee_id,
    'activeTasksTransferred', v_tasks_moved,
    'recurrenceTemplatesTransferred', v_templates_moved
  );
end;
$$;

-- 10. Row-Level Security & Role Helpers
create or replace function public.is_pms_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.employees e
    where e.auth_user_id = auth.uid()
      and e.is_active = true
      and lower(coalesce(e.role, 'employee')) in ('admin', 'partner', 'ca', 'superadmin')
  );
$$;

alter table public.tasks_master enable row level security;
alter table public.recurrence_templates enable row level security;
alter table public.client_tasks enable row level security;
alter table public.task_logs enable row level security;
alter table public.billing_entities enable row level security;
alter table public.billing_sequences enable row level security;
alter table public.invoices enable row level security;
alter table public.otp_verifications enable row level security;

revoke all on public.tasks_master, public.recurrence_templates, public.client_tasks,
  public.task_logs, public.billing_entities, public.billing_sequences,
  public.otp_verifications from anon;

grant select on public.tasks_master, public.billing_entities, public.client_tasks,
  public.task_logs, public.recurrence_templates to authenticated;
grant insert, update on public.client_tasks, public.task_logs, public.recurrence_templates to authenticated;
grant insert, update, delete on public.tasks_master, public.billing_entities, public.invoices, public.billing_sequences to authenticated;

grant all on public.tasks_master, public.recurrence_templates, public.client_tasks,
  public.task_logs, public.billing_entities, public.billing_sequences,
  public.invoices, public.otp_verifications to service_role;

-- Read-only catalog policies for authenticated staff; Admin-only writes
drop policy if exists "Authenticated read tasks_master" on public.tasks_master;
create policy "Authenticated read tasks_master" on public.tasks_master
  for select to authenticated using (true);

drop policy if exists "Admin manage tasks_master" on public.tasks_master;
create policy "Admin manage tasks_master" on public.tasks_master
  for all to authenticated using (public.is_pms_admin()) with check (public.is_pms_admin());

drop policy if exists "Authenticated read billing_entities" on public.billing_entities;
create policy "Authenticated read billing_entities" on public.billing_entities
  for select to authenticated using (true);

drop policy if exists "Admin manage billing_entities" on public.billing_entities;
create policy "Admin manage billing_entities" on public.billing_entities
  for all to authenticated using (public.is_pms_admin()) with check (public.is_pms_admin());

drop policy if exists "Staff read assigned or admin all client_tasks" on public.client_tasks;
create policy "Staff read assigned or admin all client_tasks" on public.client_tasks
  for select to authenticated using (
    public.is_pms_admin()
    or assignee_id in (select id from public.employees where auth_user_id = auth.uid())
  );

drop policy if exists "Staff update assigned or admin all client_tasks" on public.client_tasks;
create policy "Staff update assigned or admin all client_tasks" on public.client_tasks
  for update to authenticated
  using (
    public.is_pms_admin()
    or assignee_id in (select id from public.employees where auth_user_id = auth.uid())
  )
  with check (
    public.is_pms_admin()
    or assignee_id in (select id from public.employees where auth_user_id = auth.uid())
  );

drop policy if exists "Admin insert client_tasks" on public.client_tasks;
create policy "Admin insert client_tasks" on public.client_tasks
  for insert to authenticated with check (public.is_pms_admin());

drop policy if exists "Authenticated read task_logs" on public.task_logs;
create policy "Authenticated read task_logs" on public.task_logs
  for select to authenticated using (
    public.is_pms_admin()
    or exists (
      select 1 from public.client_tasks ct
      join public.employees e on e.id = ct.assignee_id
      where ct.id = client_task_id and e.auth_user_id = auth.uid()
    )
  );

drop policy if exists "Staff insert task_logs" on public.task_logs;
create policy "Staff insert task_logs" on public.task_logs
  for insert to authenticated with check (
    public.is_pms_admin()
    or exists (
      select 1 from public.client_tasks ct
      join public.employees e on e.id = ct.assignee_id
      where ct.id = client_task_id and e.auth_user_id = auth.uid()
    )
  );

drop policy if exists "Staff read recurrence_templates" on public.recurrence_templates;
create policy "Staff read recurrence_templates" on public.recurrence_templates
  for select to authenticated using (
    public.is_pms_admin()
    or assignee_id in (select id from public.employees where auth_user_id = auth.uid())
  );

drop policy if exists "Admin manage recurrence_templates" on public.recurrence_templates;
create policy "Admin manage recurrence_templates" on public.recurrence_templates
  for all to authenticated using (public.is_pms_admin()) with check (public.is_pms_admin());

drop policy if exists "Admin manage invoices" on public.invoices;
create policy "Admin manage invoices" on public.invoices
  for all to authenticated using (public.is_pms_admin()) with check (public.is_pms_admin());

drop policy if exists "Admin manage billing_sequences" on public.billing_sequences;
create policy "Admin manage billing_sequences" on public.billing_sequences
  for all to authenticated using (public.is_pms_admin()) with check (public.is_pms_admin());
