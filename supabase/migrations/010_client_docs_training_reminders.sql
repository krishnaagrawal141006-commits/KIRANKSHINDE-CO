-- FinSync OS — 010: Client Final_Shareable Documents, Staff Managed Passwords, Training Videos & Office Reminders

-- 1. Client Final_Shareable Document Vault Index
create table if not exists public.client_documents (
  id uuid primary key default gen_random_uuid(),
  client_id text references public.clients(id) on delete cascade,
  client_name text not null,
  client_phone text,
  fy_code text not null default '2025-26',
  category text not null default 'General',
  title text not null,
  file_name text not null,
  folder_type text not null default 'Final_Shareable'
    check (folder_type in ('Final_Shareable', 'Raw_Client_Docs', 'Working_Files')),
  storage_provider text not null default 'onedrive'
    check (storage_provider in ('onedrive', 'supabase', 'external')),
  drive_path text,
  onedrive_item_id text,
  external_url text,
  uploaded_by uuid references public.employees(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Ensure columns exist if client_documents was created in an earlier schema
alter table public.client_documents add column if not exists client_name text;
alter table public.client_documents add column if not exists client_phone text;
alter table public.client_documents add column if not exists fy_code text not null default '2025-26';
alter table public.client_documents add column if not exists category text not null default 'General';
alter table public.client_documents add column if not exists title text;
alter table public.client_documents add column if not exists file_name text;
alter table public.client_documents add column if not exists folder_type text not null default 'Final_Shareable';
alter table public.client_documents add column if not exists storage_provider text not null default 'onedrive';
alter table public.client_documents add column if not exists drive_path text;
alter table public.client_documents add column if not exists onedrive_item_id text;
alter table public.client_documents add column if not exists external_url text;
alter table public.client_documents add column if not exists uploaded_by uuid references public.employees(id) on delete set null;

create index if not exists client_documents_lookup_idx
  on public.client_documents (client_id, folder_type, fy_code, created_at desc);

alter table public.client_documents enable row level security;
grant all on table public.client_documents to service_role;
grant select, insert, delete on table public.client_documents to authenticated;

drop policy if exists "Authenticated can read client_documents" on public.client_documents;
create policy "Authenticated can read client_documents"
  on public.client_documents for select to authenticated
  using (true);

drop policy if exists "Authenticated can insert client_documents" on public.client_documents;
create policy "Authenticated can insert client_documents"
  on public.client_documents for insert to authenticated
  with check (true);

-- 2. Admin-managed Staff Password Ledger (never exposed to employee bootstrap)
alter table public.employees
  add column if not exists managed_password text;

-- 3. Private / Unlisted YouTube Training Videos
create table if not exists public.training_videos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'General',
  youtube_url text not null,
  youtube_id text not null,
  description text,
  sort_order integer not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.training_videos enable row level security;
grant all on table public.training_videos to service_role;
grant select on table public.training_videos to authenticated;

drop policy if exists "Authenticated can read training_videos" on public.training_videos;
create policy "Authenticated can read training_videos"
  on public.training_videos for select to authenticated
  using (true);

-- 4. Office & Personal Maintenance Reminders
create table if not exists public.office_reminders (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'Office Maintenance',
  frequency text not null default 'Monthly'
    check (frequency in ('Monthly', 'Quarterly', 'Half-Yearly', 'Yearly', 'One-Time')),
  next_due_date date not null,
  remind_days_before integer not null default 3,
  notes text,
  is_active boolean not null default true,
  last_completed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.office_reminders enable row level security;
grant all on table public.office_reminders to service_role;
grant select, insert, update, delete on table public.office_reminders to authenticated;

drop policy if exists "Authenticated can manage office_reminders" on public.office_reminders;
create policy "Authenticated can manage office_reminders"
  on public.office_reminders for all to authenticated
  using (true) with check (true);

insert into public.office_reminders (title, category, frequency, next_due_date, remind_days_before, notes)
select * from (
  values
    ('Office AC Servicing & Filter Cleaning', 'Office Maintenance', 'Half-Yearly', (current_date + interval '30 days')::date, 5, 'Split AC units in cabin & staff hall'),
    ('Inverter Battery Distilled Water Check', 'Office Maintenance', 'Monthly', (current_date + interval '15 days')::date, 3, 'Check battery water level & backup health'),
    ('Office Internet / Software AMC Renewal', 'AMC / Renewal', 'Yearly', (current_date + interval '45 days')::date, 7, 'Tally TSS, Broadband & Antivirus renewal')
) as seed(title, category, frequency, next_due_date, remind_days_before, notes)
where not exists (select 1 from public.office_reminders limit 1);

