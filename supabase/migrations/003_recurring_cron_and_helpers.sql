-- FinSync OS — Zero-Approval Recurring Engine + Optional Guarded pg_cron

create or replace function public.compute_next_run_date(p_current date, p_frequency text)
returns date
language plpgsql
immutable
as $$
begin
  case p_frequency
    when 'monthly' then return (p_current + interval '1 month')::date;
    when 'quarterly' then return (p_current + interval '3 months')::date;
    when 'yearly' then return (p_current + interval '1 year')::date;
    else raise exception 'Unsupported recurrence frequency: %', p_frequency;
  end case;
end;
$$;

create or replace function public.format_period_label(p_date date, p_frequency text)
returns text
language plpgsql
immutable
as $$
declare
  fy text := public.current_indian_fy(p_date);
  m integer := extract(month from p_date)::integer;
  q text;
begin
  if p_frequency = 'monthly' then
    return to_char(p_date, 'Mon YYYY');
  elsif p_frequency = 'quarterly' then
    if m between 4 and 6 then q := 'Q1';
    elsif m between 7 and 9 then q := 'Q2';
    elsif m between 10 and 12 then q := 'Q3';
    else q := 'Q4';
    end if;
    return q || ' FY' || fy;
  elsif p_frequency = 'yearly' then
    return 'FY ' || fy;
  end if;
  return to_char(p_date, 'YYYY-MM-DD');
end;
$$;

-- Zero-Approval Auto-Generator: directly activates recurring client_tasks with current assignee_id
create or replace function public.generate_due_recurring_tasks(p_as_of date default current_date)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rec record;
  v_period text;
  v_new_id uuid;
  v_created_ids uuid[] := '{}';
  v_created_count integer := 0;
begin
  for rec in
    select
      rt.id as template_id,
      rt.client_id,
      rt.task_master_id,
      rt.assignee_id,
      rt.frequency,
      rt.next_run_date,
      tm.is_active as master_active
    from public.recurrence_templates rt
    join public.tasks_master tm on tm.id = rt.task_master_id
    join public.clients c on c.id = rt.client_id
    where rt.is_active = true
      and tm.is_active = true
      and c.is_active = true
      and rt.next_run_date <= p_as_of
    order by rt.next_run_date asc
  loop
    v_period := public.format_period_label(rec.next_run_date, rec.frequency);

    insert into public.client_tasks (
      client_id,
      task_master_id,
      assignee_id,
      status,
      due_date,
      period_label,
      billing_status,
      time_spent_minutes,
      latest_remark,
      recurrence_template_id
    )
    values (
      rec.client_id,
      rec.task_master_id,
      rec.assignee_id,
      'On Board',
      rec.next_run_date,
      v_period,
      'unbilled',
      0,
      'Auto-activated recurring engagement (' || v_period || ')',
      rec.template_id
    )
    on conflict (recurrence_template_id, period_label)
      where recurrence_template_id is not null and period_label is not null
    do nothing
    returning id into v_new_id;

    if v_new_id is not null then
      v_created_ids := array_append(v_created_ids, v_new_id);
      v_created_count := v_created_count + 1;
    end if;

    update public.recurrence_templates
    set
      last_generated_period = v_period,
      next_run_date = public.compute_next_run_date(rec.next_run_date, rec.frequency)
    where id = rec.template_id;
  end loop;

  return jsonb_build_object(
    'asOf', p_as_of,
    'createdCount', v_created_count,
    'createdIds', to_jsonb(v_created_ids)
  );
end;
$$;

-- Guarded optional pg_cron schedule (runs cleanly even on plans without pg_cron privileges;
-- Next.js /api/cron/recurring serves as primary/backup scheduler).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    begin
      perform cron.unschedule('finsync-daily-recurring-tasks');
    exception when others then
      null;
    end;

    begin
      perform cron.schedule(
        'finsync-daily-recurring-tasks',
        '45 18 * * *', -- 00:15 IST daily
        $cron$select public.generate_due_recurring_tasks(current_date);$cron$
      );
      raise notice 'Scheduled pg_cron job finsync-daily-recurring-tasks.';
    exception when others then
      raise notice 'pg_cron present but scheduling skipped (%). Use /api/cron/recurring.', sqlerrm;
    end;
  else
    raise notice 'pg_cron extension not installed; use /api/cron/recurring for scheduled activation.';
  end if;
end
$$;
