begin;

-- MANAGER AVAILABILITY ACTIVITY HISTORY

create table public.manager_mode_events (

  id uuid primary key
    default gen_random_uuid(),

  branch_id uuid not null,

  worker_id uuid not null,

  actor uuid not null,

  old_mode text not null,

  new_mode text not null,

  created_at timestamptz not null
    default clock_timestamp()

);

alter table public.manager_mode_events
enable row level security;

revoke all on public.manager_mode_events
from public, anon, authenticated;


-- LOAD STAFF FOR THE ASSIGNED BRANCH

create function public.manager_team(
  p_branch uuid
)

returns table (

  worker uuid,

  person text,

  setting text,

  state text,

  upcoming bigint

)

language sql
security definer
set search_path = ''

as $$

  select

    w.id,

    t.person,

    t.setting,

    t.state,

    (

      select count(*)

      from public.appointments a

      where a.worker_id = w.id

        and a.status = 'confirmed'

        and a.ticket_day = (
          now() at time zone 'Africa/Accra'
        )::date

        and a.ends_at > now()

    )

  from public.branch_roles r

  join public.branches b
    on b.id = r.branch_id

  cross join lateral public.team_today(
    b.business_id,
    null,
    null
  ) t

  join public.workers w
    on w.id = t.worker
    and w.branch_id = b.id

  where r.branch_id = p_branch

    and r.user_id = auth.uid()

    and r.role = 'manager'

    and w.active

  order by t.person, w.id;

$$;


-- CHANGE DAILY WORKER AVAILABILITY

create function public.manager_mode(

  p_branch uuid,

  p_worker uuid,

  p_day date,

  p_expected text,

  p_mode text

)

returns text

language plpgsql
security definer
set search_path = ''

as $$

declare

  prior text;

  stamp timestamptz;

begin


  -- VERIFY MANAGER ACCESS

  perform 1

  from public.branch_roles

  where branch_id = p_branch

    and user_id = auth.uid()

    and role = 'manager'

  for share;

  if not found then

    return 'denied';

  end if;


  -- VALIDATE REQUESTED SETTING

  if p_mode is null

    or p_mode not in (

      'Auto',

      'On break',

      'Unavailable'

    )

  then

    return 'invalid';

  end if;


  -- LOCK WORKER AND CHECK CURRENT SETTING

  select

    case

      when mode_date = p_day

      then day_mode

      else 'Auto'

    end

  into prior

  from public.workers

  where id = p_worker

    and branch_id = p_branch

    and active

  for update;


  if not found

    or prior is distinct from p_expected

  then

    return 'changed';

  end if;


  -- VERIFY CURRENT GHANA DATE

  stamp := clock_timestamp();

  if p_day is distinct from (

    stamp at time zone 'Africa/Accra'

  )::date

  then

    return 'changed';

  end if;


  if prior = p_mode then

    return 'same';

  end if;


  -- PROTECT ACTIVE CUSTOMERS AND APPOINTMENTS

  if p_mode <> 'Auto'

    and (

      exists (

        select 1

        from public.queue_tickets

        where worker_id = p_worker

          and ticket_day = p_day

          and status in (
            'called',
            'serving'
          )

      )

      or exists (

        select 1

        from public.appointments

        where worker_id = p_worker

          and status = 'confirmed'

          and (

            serving_at is not null

            or (

              ends_at > stamp

              and (

                checked_in_at is not null

                or starts_at <=
                  stamp + interval '15 minutes'

              )

            )

          )

      )

    )

  then

    return 'busy';

  end if;


  -- UPDATE WORKER AVAILABILITY

  update public.workers

  set day_mode = p_mode,

      mode_date = p_day

  where id = p_worker

    and branch_id = p_branch;

  if not found then

    return 'changed';

  end if;


  -- RECORD MANAGER ACTIVITY

  insert into public.manager_mode_events (

    branch_id,

    worker_id,

    actor,

    old_mode,

    new_mode

  )

  values (

    p_branch,

    p_worker,

    auth.uid(),

    prior,

    p_mode

  );


  return 'ok';

end;

$$;


-- FUNCTION PERMISSIONS

revoke all on function

  public.manager_team(uuid),

  public.manager_mode(
    uuid, uuid, date, text, text
  )

from public, anon, authenticated;


grant execute on function

  public.manager_team(uuid),

  public.manager_mode(
    uuid, uuid, date, text, text
  )

to authenticated;


-- RELOAD SUPABASE SCHEMA

notify pgrst, 'reload schema';

commit;


-- VERIFY INSTALLATION

select

  to_regprocedure(
    'public.manager_team(uuid)'
  )::text as manager_team,

  to_regprocedure(
    'public.manager_mode(uuid,uuid,date,text,text)'
  )::text as manager_mode,

  has_function_privilege(
    'authenticated',
    'public.manager_mode(uuid,uuid,date,text,text)',
    'execute'
  ) as can_run;