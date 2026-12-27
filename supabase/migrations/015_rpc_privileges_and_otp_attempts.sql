-- FinSync OS — 015: Lock down SECURITY DEFINER RPCs, OTP brute-force lockout & scoped notifications
-- Apply after migrations 001–014.

-- 1. Durable OTP brute-force attempt tracking (max 5 failed tries per challenge)
alter table public.otp_verifications
  add column if not exists failed_attempts integer not null default 0;

-- 2. Optional per-employee/user notification recipient scoping (for non-admin notification-read)
alter table public.admin_notifications
  add column if not exists recipient_employee_id uuid references public.employees(id) on delete set null;

alter table public.admin_notifications
  add column if not exists recipient_user_id uuid;

create index if not exists admin_notifications_recipient_idx
  on public.admin_notifications (recipient_employee_id, is_read);

-- Allow employees to read/update only their own notifications via PostgREST (Admin keeps full access)
drop policy if exists "Admin read admin_notifications" on public.admin_notifications;
create policy "Admin or recipient read admin_notifications"
  on public.admin_notifications for select to authenticated
  using (
    public.is_pms_admin()
    or recipient_employee_id = public.current_employee_id()
    or recipient_user_id = auth.uid()
  );

drop policy if exists "Admin manage admin_notifications" on public.admin_notifications;
create policy "Admin manage admin_notifications"
  on public.admin_notifications for all to authenticated
  using (public.is_pms_admin())
  with check (public.is_pms_admin());

create policy "Recipient mark own admin_notifications read"
  on public.admin_notifications for update to authenticated
  using (
    recipient_employee_id = public.current_employee_id()
    or recipient_user_id = auth.uid()
  )
  with check (
    recipient_employee_id = public.current_employee_id()
    or recipient_user_id = auth.uid()
  );

-- 3. Restrict SECURITY DEFINER business RPCs exclusively to server-side service_role
-- (Keep is_pms_admin() and current_employee_id() executable by authenticated for RLS policy checks.)
revoke execute on function public.next_invoice_number(text, text, text) from public, anon, authenticated;
grant execute on function public.next_invoice_number(text, text, text) to service_role;

revoke execute on function public.log_client_task_progress(uuid, uuid, text, integer, text) from public, anon, authenticated;
grant execute on function public.log_client_task_progress(uuid, uuid, text, integer, text) to service_role;

revoke execute on function public.log_client_task_progress(uuid, uuid, text, integer, text, text, boolean) from public, anon, authenticated;
grant execute on function public.log_client_task_progress(uuid, uuid, text, integer, text, text, boolean) to service_role;

revoke execute on function public.reassign_client_task(uuid, uuid) from public, anon, authenticated;
grant execute on function public.reassign_client_task(uuid, uuid) to service_role;

revoke execute on function public.disable_employee_and_reassign(uuid, uuid, date) from public, anon, authenticated;
grant execute on function public.disable_employee_and_reassign(uuid, uuid, date) to service_role;

revoke execute on function public.generate_due_recurring_tasks(date) from public, anon, authenticated;
grant execute on function public.generate_due_recurring_tasks(date) to service_role;
