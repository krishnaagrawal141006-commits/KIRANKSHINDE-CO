-- FinSync OS (Kiran K. Shinde & Co.) — 004: ODS Detailed Workflow Checklists & Client Document Templates
-- Additive migration storing all 13 sheets from Work_Flow_Process_and_Questions_updated_on_20_10_2021.ods

create table if not exists public.ods_workflow_templates (
  id text primary key,
  sheet_index integer not null unique,
  sheet_name text not null,
  title text not null,
  note text,
  portal_urls jsonb not null default '[]'::jsonb,
  form_links jsonb not null default '[]'::jsonb,
  client_documents_required jsonb not null default '[]'::jsonb,
  closing_deliverables jsonb not null default '[]'::jsonb,
  internal_controls jsonb not null default '[]'::jsonb,
  sections jsonb not null default '[]'::jsonb,
  raw_row_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.tasks_master
  add column if not exists ods_workflow_id text references public.ods_workflow_templates(id) on delete set null;

alter table public.ods_workflow_templates enable row level security;

revoke all on public.ods_workflow_templates from anon;
grant select on public.ods_workflow_templates to authenticated;
grant insert, update, delete on public.ods_workflow_templates to authenticated;
grant all on public.ods_workflow_templates to service_role;

drop policy if exists "Authenticated read ods_workflow_templates" on public.ods_workflow_templates;
create policy "Authenticated read ods_workflow_templates" on public.ods_workflow_templates
  for select to authenticated using (true);

drop policy if exists "Admin manage ods_workflow_templates" on public.ods_workflow_templates;
create policy "Admin manage ods_workflow_templates" on public.ods_workflow_templates
  for all to authenticated using (public.is_pms_admin()) with check (public.is_pms_admin());

