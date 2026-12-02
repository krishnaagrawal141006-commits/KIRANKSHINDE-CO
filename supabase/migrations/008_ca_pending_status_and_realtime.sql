-- FinSync OS — 008: Add 'Pending by CA Kiran Shinde Sir' status + enable Supabase Realtime

alter table public.client_tasks drop constraint if exists client_tasks_status_check;
alter table public.client_tasks add constraint client_tasks_status_check check (
  status in (
    'On Board',
    'Pending',
    'In Process',
    'Pending with Employee',
    'Rechecking',
    'Pending from Client',
    'Pending from Department',
    'Pending for Approval',
    'Pending by CA Kiran Shinde Sir',
    'Completed'
  )
);

alter table public.task_logs drop constraint if exists task_logs_status_check;
alter table public.task_logs add constraint task_logs_status_check check (
  status in (
    'On Board',
    'Pending',
    'In Process',
    'Pending with Employee',
    'Rechecking',
    'Pending from Client',
    'Pending from Department',
    'Pending for Approval',
    'Pending by CA Kiran Shinde Sir',
    'Completed'
  )
);

do $$
begin
  alter publication supabase_realtime add table public.client_tasks;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.task_logs;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.task_subassignments;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.admin_notifications;
exception when duplicate_object then null;
end $$;

