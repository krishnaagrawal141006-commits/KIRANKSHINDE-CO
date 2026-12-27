-- FinSync OS — 014: Performance Indexes for Hot Queries & Foreign Keys
-- Safe, idempotent migration (uses IF NOT EXISTS).
-- Run after 001–013.

-- Client task lookups (Admin board, Employee assigned view, Due alerts)
create index if not exists client_tasks_client_idx
  on public.client_tasks (client_id);

create index if not exists client_tasks_assignee_status_idx
  on public.client_tasks (assignee_id, status);

create index if not exists client_tasks_due_date_idx
  on public.client_tasks (due_date)
  where status <> 'Completed';

-- Legacy compliance board lookups (api/employee/update-task & api/admin/list-tasks)
create index if not exists compliance_tasks_assigned_email_idx
  on public.compliance_tasks (lower(assigned_employee_email));

-- Billing / invoice joins and filtering
create index if not exists invoices_client_created_idx
  on public.invoices (client_id, created_at desc);

create index if not exists invoices_entity_status_idx
  on public.invoices (billing_entity_id, settlement_status);

-- Tally sync queue polling (pending items fetched every 4 seconds)
create index if not exists tally_sync_queue_status_created_idx
  on public.tally_sync_queue (status, source_type, created_at asc);

-- Client portal OTP & active client lookups
create index if not exists clients_active_name_idx
  on public.clients (is_active, name);
