begin;

-- STAFF ACTIVITY HISTORY

create table public.desk_events (

  id uuid primary key
    default gen_random_uuid(),

  branch_id uuid not null,

  ticket_id uuid not null,

  actor uuid not null,

  action text not null,

  created_at timestamptz not null
    default clock_timestamp()

);

alter table public.desk_events
enable row level security;

revoke all on public.desk_events
from public, anon, authenticated;


-- IDENTIFY THE NEXT CUSTOMER FOR EACH WORKER

create function public.branch_desk_live()

returns setof jsonb

language sql
stable
security definer
set search_path = ''

as $$

  select d || jsonb_build_object(

    'next_ids',

    array(

      select distinct on (q.worker_id)
        q.id

      from public.queue_tickets q

      where q.branch_id = (d->>'id')::uuid

        and q.ticket_day = (d->>'day')::date

        and q.status = 'waiting'

      order by q.worker_id, q.ticket_no

    )

  )

  from public.branch_desk() as desks(d);

$$;


-- MANAGE CUSTOMER TICKETS

create function public.desk_ticket_action(

  p_branch uuid,
  p_id uuid,
  p_expected text,
  p_action text

)

returns text

language plpgsql
security definer
set search_path = ''

as $$

declare

  t public.queue_tickets%rowtype;

  stamp timestamptz;

begin


  -- VERIFY BRANCH ACCESS

  perform 1

  from public.branch_roles

  where branch_id = p_branch

    and user_id = auth.uid()

    and role in (
      'manager',
      'receptionist'
    )

  for share;

  if not found then

    return 'denied';

  end if;


  -- LOCK CUSTOMER TICKET

  select *
  into t

  from public.queue_tickets

  where id = p_id

    and branch_id = p_branch

    and status = p_expected

    and status in (
      'waiting',
      'called'
    )

  for update nowait;

  if not found then

    return 'changed';

  end if;


  -- LOCK ASSIGNED WORKER

  perform 1

  from public.workers

  where id = t.worker_id

    and branch_id = p_branch

  for update nowait;

  if not found then

    return 'changed';

  end if;


  -- VERIFY GHANA DATE

  stamp := clock_timestamp();

  if t.ticket_day <> (
    stamp at time zone 'Africa/Accra'
  )::date

  then

    return 'changed';

  end if;


  -- CALL NEXT CUSTOMER

  if p_action = 'call'
    and t.status = 'waiting'

  then


    -- PREVENT QUEUE SKIPPING

    if exists (

      select 1

      from public.queue_tickets

      where worker_id = t.worker_id

        and ticket_day = t.ticket_day

        and status = 'waiting'

        and ticket_no < t.ticket_no

    ) then

      return 'order';

    end if;


    -- VERIFY WORKER AVAILABILITY

    if not exists (

      select 1

      from public.service_team

      where worker_id = t.worker_id

        and service_id = t.service_id

        and status = 'Available'

    ) then

      return 'off';

    end if;


    -- PREVENT APPOINTMENT CONFLICTS

    if exists (

      select 1

      from public.appointments a

      where a.status = 'confirmed'

        and (
          a.worker_id = t.worker_id

          or a.customer_id = t.customer_id
        )

        and (

          a.serving_at is not null

          or (

            a.starts_at <
              stamp + make_interval(
                mins => t.minutes
              )

            and a.ends_at > stamp

          )

        )

    ) then

      return 'conflict';

    end if;


    -- UPDATE TICKET STATUS

    update public.queue_tickets

    set status = 'called',

        called_at = stamp

    where id = t.id;


  -- MARK CUSTOMER AS MISSED

  elsif p_action = 'missed'

    and t.status = 'called'

  then

    update public.queue_tickets

    set status = 'missed',

        closed_at = stamp

    where id = t.id;


  -- CANCEL WAITING OR CALLED TICKET

  elsif p_action = 'cancel' then

    update public.queue_tickets

    set status = 'cancelled',

        closed_at = stamp

    where id = t.id;


  else

    return 'changed';

  end if;


  if not found then

    return 'changed';

  end if;


  -- RECORD STAFF ACTIVITY

  insert into public.desk_events (

    branch_id,
    ticket_id,
    actor,
    action

  )

  values (

    p_branch,
    t.id,
    auth.uid(),
    p_action

  );


  return 'ok';


exception

  when lock_not_available then

    return 'changed';

  when raise_exception then

    return 'blocked';

end;

$$;


-- FUNCTION PERMISSIONS

revoke all on function

  public.branch_desk_live(),

  public.desk_ticket_action(
    uuid, uuid, text, text
  )

from public, anon, authenticated;


grant execute on function

  public.branch_desk_live(),

  public.desk_ticket_action(
    uuid, uuid, text, text
  )

to authenticated;


-- RELOAD SUPABASE SCHEMA

notify pgrst, 'reload schema';

commit;


-- VERIFY INSTALLATION

select

  to_regprocedure(
    'public.branch_desk_live()'
  )::text as branch_dashboard,

  to_regprocedure(
    'public.desk_ticket_action(uuid,uuid,text,text)'
  )::text as ticket_action,

  has_function_privilege(
    'authenticated',
    'public.desk_ticket_action(uuid,uuid,text,text)',
    'execute'
  ) as can_run;