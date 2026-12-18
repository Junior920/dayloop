begin;

-- BRANCH DESK DASHBOARD

create function public.branch_desk()
returns setof jsonb
language sql
stable
security definer
set search_path = ''
as $$

  with access_list as (

    select
      branch_id,
      bool_or(role = 'manager') as manager

    from public.branch_roles

    where user_id = auth.uid()
      and role in ('manager', 'receptionist')

    group by branch_id

  ),

  today as (

    select
      (now() at time zone 'Africa/Accra')::date as d

  )

  select jsonb_build_object(

    'id', br.id,
    'shop', b.name,
    'place', br.name,
    'manager', r.manager,
    'day', d,

    'open',
    coalesce(br.queue_open_date = d, false),

    'items',

    coalesce((

      select jsonb_agg(
        to_jsonb(v)
        order by v.kind, v.expected, v.num
      )

      from (

        -- LIVE QUEUE CUSTOMERS

        select
          'A' as kind,
          q.id,
          q.ticket_no as num,
          q.customer_name as person,
          w.name as worker,
          s.name as service,

          null::timestamptz as expected,
          null::text as slot,

          false as eligible,

          case

            when q.status = 'serving'
              and q.processing_until <= now()
            then 'Ready to resume'

            when q.status = 'serving'
              and q.processing_until is not null
            then 'Processing'

            else q.status

          end as state

        from public.queue_tickets q

        join public.workers w
          on w.id = q.worker_id

        join public.services s
          on s.id = q.service_id

        where q.branch_id = br.id
          and q.ticket_day = d
          and q.status in (
            'waiting',
            'called',
            'serving'
          )

        union all

        -- APPOINTMENT CUSTOMERS

        select
          'B',
          a.id,
          a.ticket_no,
          a.customer_name,
          w.name,
          s.name,
          a.starts_at,

          to_char(
            a.starts_at at time zone 'Africa/Accra',
            'HH24:MI'
          ),

          a.checked_in_at is null
            and now() >= a.starts_at - interval '15 minutes'
            and now() < a.ends_at,

          case

            when a.serving_at is not null
            then 'Serving'

            when a.ends_at <= now()
            then 'Outcome pending'

            when a.checked_in_at is not null
            then 'Checked in'

            else 'Confirmed'

          end

        from public.appointments a

        join public.workers w
          on w.id = a.worker_id

        join public.services s
          on s.id = a.service_id

        where a.branch_id = br.id
          and a.ticket_day = d
          and a.status = 'confirmed'

      ) v

    ), '[]'::jsonb)

  )

  from access_list r

  join public.branches br
    on br.id = r.branch_id

  join public.businesses b
    on b.id = br.business_id

  cross join today

  order by b.name, br.name;

$$;


-- BRANCH DESK ACTIONS

create function public.desk_update(
  p_branch uuid,
  p_day date,
  p_action text,
  p_id uuid,
  p_expected timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare

  a public.appointments%rowtype;

  stamp timestamptz;

begin

  -- VERIFY STAFF PERMISSIONS

  perform 1
  from public.branch_roles

  where branch_id = p_branch
    and user_id = auth.uid()

    and (
      role = 'manager'

      or (
        role = 'receptionist'
        and p_action = 'arrive'
      )
    )

  for share;

  if not found then
    return false;
  end if;


  -- APPOINTMENT CHECK-IN

  if p_action = 'arrive' then

    select *
    into a

    from public.appointments

    where id = p_id
      and branch_id = p_branch
      and ticket_day = p_day
      and starts_at = p_expected
      and status = 'confirmed'
      and checked_in_at is null

    for update;

    if not found then
      return false;
    end if;

    perform 1
    from public.workers
    where id = a.worker_id
    for update;

    stamp := clock_timestamp();

    if p_day is distinct from
      (stamp at time zone 'Africa/Accra')::date

      or stamp < a.starts_at - interval '15 minutes'

      or stamp >= a.ends_at

    then

      return false;

    end if;

    update public.appointments
    set checked_in_at = stamp
    where id = a.id;

    return found;

  end if;


  -- OPEN OR CLOSE BRANCH QUEUE

  if p_action in ('open', 'close') then

    update public.branches

    set queue_open_date =

      case
        when p_action = 'open'
        then p_day
        else null
      end

    where id = p_branch

      and p_day = (
        clock_timestamp() at time zone 'Africa/Accra'
      )::date

      and coalesce(
        queue_open_date = p_day,
        false
      ) = (p_action = 'close');

    return found;

  end if;

  return false;

end;
$$;


-- FUNCTION PERMISSIONS

revoke all on function
  public.branch_desk(),
  public.desk_update(
    uuid, date, text, uuid, timestamptz
  )
from public, anon, authenticated;

grant execute on function
  public.branch_desk(),
  public.desk_update(
    uuid, date, text, uuid, timestamptz
  )
to authenticated;


-- RELOAD DATABASE SCHEMA

notify pgrst, 'reload schema';

commit;


-- VERIFY INSTALLATION

select

  to_regprocedure(
    'public.branch_desk()'
  )::text as branch_desk,

  to_regprocedure(
    'public.desk_update(uuid,date,text,uuid,timestamptz)'
  )::text as desk_update,

  has_function_privilege(
    'authenticated',
    'public.branch_desk()',
    'execute'
  ) as can_run;