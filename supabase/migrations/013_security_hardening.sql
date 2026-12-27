-- FinSync OS — 013: Security Hardening (Drop Plaintext Passwords & Tighten RLS)
-- Apply on Supabase after migrations 001–012.
-- Note: Server API routes (/api/pms, /api/tally, /api/admin/*) use service_role and continue working normally.

-- 1. Helper to resolve the logged-in employee row UUID from auth.uid()
create or replace function public.current_employee_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select e.id
  from public.employees e
  where e.auth_user_id = auth.uid()
  limit 1;
$$;

-- 2. Remove plaintext staff password column (use Supabase Auth password reset instead)
update public.employees
  set managed_password = null
  where managed_password is not null;

alter table public.employees
  drop column if exists managed_password;

-- 3. Tighten task_subassignments RLS (006)
drop policy if exists "Authenticated can read task subassignments" on public.task_subassignments;
create policy "Admin or assignee read task_subassignments"
  on public.task_subassignments for select to authenticated
  using (public.is_pms_admin() or assignee_id = public.current_employee_id());

drop policy if exists "Authenticated can manage task subassignments" on public.task_subassignments;
create policy "Admin manage task_subassignments"
  on public.task_subassignments for all to authenticated
  using (public.is_pms_admin())
  with check (public.is_pms_admin());

create policy "Assignee update own task_subassignments"
  on public.task_subassignments for update to authenticated
  using (assignee_id = public.current_employee_id())
  with check (assignee_id = public.current_employee_id());

-- 4. Tighten admin_notifications RLS (007) — Admin only
drop policy if exists "Authenticated can read admin notifications" on public.admin_notifications;
create policy "Admin read admin_notifications"
  on public.admin_notifications for select to authenticated
  using (public.is_pms_admin());

drop policy if exists "Authenticated can update admin notifications" on public.admin_notifications;
create policy "Admin manage admin_notifications"
  on public.admin_notifications for all to authenticated
  using (public.is_pms_admin())
  with check (public.is_pms_admin());

-- 5. Tighten client_documents RLS (010) — Admin only (client OTP downloads use service_role via /api/pms)
drop policy if exists "Authenticated can read client_documents" on public.client_documents;
create policy "Admin read client_documents"
  on public.client_documents for select to authenticated
  using (public.is_pms_admin());

drop policy if exists "Authenticated can insert client_documents" on public.client_documents;
create policy "Admin manage client_documents"
  on public.client_documents for all to authenticated
  using (public.is_pms_admin())
  with check (public.is_pms_admin());

-- 6. Tighten office_reminders RLS (010) — Admin only
drop policy if exists "Authenticated can manage office_reminders" on public.office_reminders;
create policy "Admin manage office_reminders"
  on public.office_reminders for all to authenticated
  using (public.is_pms_admin())
  with check (public.is_pms_admin());

-- 7. Tighten employee_attendance RLS (011) — Admin or own attendance rows
drop policy if exists "Authenticated can read employee_attendance" on public.employee_attendance;
create policy "Admin or self read employee_attendance"
  on public.employee_attendance for select to authenticated
  using (public.is_pms_admin() or employee_id = public.current_employee_id());

drop policy if exists "Admin manage employee_attendance" on public.employee_attendance;
create policy "Admin manage employee_attendance"
  on public.employee_attendance for all to authenticated
  using (public.is_pms_admin())
  with check (public.is_pms_admin());

revoke insert, update, delete on table public.employee_attendance from authenticated;
grant select on table public.employee_attendance to authenticated;

-- 8. Tighten employee_monthly_reviews RLS (011) — Admin sees all; employee sees only own PUBLISHED slips
drop policy if exists "Authenticated can read employee_monthly_reviews" on public.employee_monthly_reviews;
create policy "Admin or self published read employee_monthly_reviews"
  on public.employee_monthly_reviews for select to authenticated
  using (
    public.is_pms_admin()
    or (employee_id = public.current_employee_id() and slip_status = 'PUBLISHED')
  );

drop policy if exists "Admin manage employee_monthly_reviews" on public.employee_monthly_reviews;
create policy "Admin manage employee_monthly_reviews"
  on public.employee_monthly_reviews for all to authenticated
  using (public.is_pms_admin())
  with check (public.is_pms_admin());

-- 9. Tighten biometric_punches RLS (012) — Admin or own punch logs
drop policy if exists "Authenticated can read biometric_punches" on public.biometric_punches;
create policy "Admin or self read biometric_punches"
  on public.biometric_punches for select to authenticated
  using (public.is_pms_admin() or employee_id = public.current_employee_id());
