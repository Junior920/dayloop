begin;

create or replace function public.complete_and_call(
  p_worker uuid,
  p_day date,
  p_num integer,
  p_next integer
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin

  -- Verify worker access

  if not exists (
    select 1
    from public.branch_roles
    where worker_id = p_worker
      and user_id = auth.uid()
      and role = 'worker'
  ) then
    return 'changed';
  end if;

  -- Lock the current customer

  perform 1
  from public.queue_tickets
  where worker_id = p_worker
    and ticket_day = p_day
    and ticket_no = p_num
    and status = 'serving'
    and processing_until is null
  for update;

  if not found then
    return 'changed';
  end if;

  -- Complete the current service

  if public.worker_action(
    p_worker,
    p_day,
    'A',
    p_num,
    null,
    'completed'
  ) is distinct from 'ok' then
    return 'changed';
  end if;

  -- Prioritise customers already called
  -- or ready to resume treatment

  if exists (
    select 1
    from public.queue_tickets
    where worker_id = p_worker
      and ticket_day = p_day
      and (
        status = 'called'
        or (
          status = 'serving'
          and processing_until <= clock_timestamp()
        )
      )
  ) then
    return 'finished';
  end if;

  -- Call the next eligible customer

  if public.queue_work(
    p_worker,
    p_day,
    p_next,
    'call',
    1
  ) = 'ok' then
    return 'called';
  end if;

  return 'finished';

end;
$$;

revoke all on function
public.complete_and_call(uuid,date,integer,integer)
from public, anon, authenticated;

grant execute on function
public.complete_and_call(uuid,date,integer,integer)
to authenticated;

notify pgrst, 'reload schema';

commit;

-- Verify installation

select
  to_regprocedure(
    'public.complete_and_call(uuid,date,integer,integer)'
  )::text as function_name,

  has_function_privilege(
    'authenticated',
    'public.complete_and_call(uuid,date,integer,integer)',
    'execute'
  ) as can_run;