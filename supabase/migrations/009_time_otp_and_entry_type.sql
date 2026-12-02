-- FinSync OS — 009: Stopwatch vs OTP-Verified Manual Time Entry on task_logs

alter table public.task_logs
  add column if not exists entry_type text not null default 'STOPWATCH'
  check (entry_type in ('STOPWATCH', 'MANUAL_OTP_VERIFIED'));

alter table public.task_logs
  add column if not exists approved_by_otp boolean not null default false;

drop function if exists public.log_client_task_progress(uuid, uuid, text, integer, text);

create or replace function public.log_client_task_progress(
  p_client_task_id uuid,
  p_user_id uuid,
  p_status text,
  p_time_spent_minutes integer,
  p_remark text,
  p_entry_type text default 'STOPWATCH',
  p_approved_by_otp boolean default false
)
returns public.client_tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task public.client_tasks;
  v_remark text := trim(coalesce(p_remark, ''));
  v_entry_type text := case when p_entry_type = 'MANUAL_OTP_VERIFIED' then 'MANUAL_OTP_VERIFIED' else 'STOPWATCH' end;
begin
  if p_time_spent_minutes is null or p_time_spent_minutes <= 0 then
    raise exception 'time_spent_minutes must be greater than 0';
  end if;
  if length(v_remark) = 0 then
    raise exception 'A work remark is mandatory before updating task progress';
  end if;

  insert into public.task_logs (client_task_id, user_id, status, time_spent_minutes, remark, entry_type, approved_by_otp)
  values (p_client_task_id, p_user_id, p_status, p_time_spent_minutes, v_remark, v_entry_type, coalesce(p_approved_by_otp, false));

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

do $$
begin
  alter publication supabase_realtime add table public.otp_verifications;
exception when duplicate_object then null;
end $$;
