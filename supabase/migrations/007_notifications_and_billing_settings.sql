-- FinSync OS — 007: Admin Notifications (New Client Uploads & Prior Notices) + Billing Entity Logo & Bank Settings

alter table public.billing_entities add column if not exists logo_url text;

create table if not exists public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'new_client_upload' check (kind in ('new_client_upload', 'client_upload', 'prior_notice', 'task_due', 'system')),
  title text not null,
  message text not null,
  client_id text references public.clients(id) on delete set null,
  client_name text,
  is_new_client boolean not null default false,
  event_date date not null default current_date,
  priority integer not null default 1,
  is_read boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_notifications_sort_idx
  on public.admin_notifications (is_read, event_date asc, priority asc, created_at desc);

alter table public.admin_notifications enable row level security;
grant all on table public.admin_notifications to service_role;
grant select, insert, update on table public.admin_notifications to authenticated;

drop policy if exists "Authenticated can read admin notifications" on public.admin_notifications;
create policy "Authenticated can read admin notifications"
  on public.admin_notifications for select to authenticated
  using (true);

drop policy if exists "Authenticated can update admin notifications" on public.admin_notifications;
create policy "Authenticated can update admin notifications"
  on public.admin_notifications for update to authenticated
  using (true);

