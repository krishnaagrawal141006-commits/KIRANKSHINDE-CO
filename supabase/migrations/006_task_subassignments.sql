-- FinSync OS — 006: Split Task / Sub-Assignments (Divide 1 Client Task among Multiple Staff)

create table if not exists public.task_subassignments (
  id uuid primary key default gen_random_uuid(),
  client_task_id uuid not null references public.client_tasks(id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  assignee_id uuid references public.employees(id) on delete set null,
  status text not null default 'Pending' check (status in ('Pending', 'In Process', 'Done')),
  due_date date,
  time_spent_minutes integer not null default 0 check (time_spent_minutes >= 0),
  remark text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists task_subassignments_task_idx
  on public.task_subassignments (client_task_id, created_at asc);

create index if not exists task_subassignments_assignee_idx
  on public.task_subassignments (assignee_id, status);

drop trigger if exists trg_task_subassignments_touch on public.task_subassignments;
create trigger trg_task_subassignments_touch before update on public.task_subassignments
  for each row execute function public.touch_updated_at();

alter table public.task_subassignments enable row level security;
grant all on table public.task_subassignments to service_role;
grant select, insert, update, delete on table public.task_subassignments to authenticated;

drop policy if exists "Authenticated can read task subassignments" on public.task_subassignments;
create policy "Authenticated can read task subassignments"
  on public.task_subassignments for select to authenticated
  using (true);

drop policy if exists "Authenticated can manage task subassignments" on public.task_subassignments;
create policy "Authenticated can manage task subassignments"
  on public.task_subassignments for all to authenticated
  using (true)
  with check (true);

