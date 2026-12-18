begin;

-- =====================================================
-- DAYLOOP WORKER OPERATIONAL CONTROLS
-- =====================================================

create or replace function public.worker_action(

  p_worker uuid,

  p_day date,

  p_kind text,

  p_num integer,

  p_slot text,

  p_action text

)

returns text

language plpgsql

security definer

set search_path = ''

as $$

declare

  q public.queue_tickets%rowtype;

  a public.appointments%rowtype;

  stamp timestamptz;

  setting text;

  busy boolean;

begin

  -- VERIFY THE EMPLOYEE ACCOUNT

  if not exists (

    select 1

    from public.branch_roles

    where worker_id = p_worker

      and user_id = auth.uid()

      and role = 'worker'

  ) then

    return 'changed';

  end if;


  -- LOAD LIVE QUEUE TICKET

  if p_kind = 'A' then

    select * into q

    from public.queue_tickets

    where worker_id = p_worker

      and ticket_day = p_day

      and ticket_no = p_num

    for update;

    if not found then
      return 'changed';
    end if;


  -- LOAD APPOINTMENT TICKET

  elsif p_kind = 'B' then

    select * into a

    from public.appointments

    where worker_id = p_worker

      and ticket_day = p_day

      and ticket_no = p_num

      and status = 'confirmed'

      and to_char(
        starts_at at time zone 'Africa/Accra',
        'HH24:MI'
      ) = p_slot

    for update;

    if not found then
      return 'changed';
    end if;


  elsif p_kind is distinct from 'shift' then

    return 'changed';

  end if;


  -- VERIFY ACTIVE WORKER AND BRANCH

  select

    case

      when w.mode_date = p_day
        then w.day_mode

      else 'Auto'

    end

  into setting

  from public.workers w

  join public.branch_roles r

    on r.worker_id = w.id

    and r.branch_id = w.branch_id

  where w.id = p_worker

    and w.active

    and r.user_id = auth.uid()

    and r.role = 'worker'

  for update of w, r;


  if not found then
    return 'changed';
  end if;


  -- CURRENT GHANA TIME

  stamp := clock_timestamp();

  if p_day is distinct from (
    stamp at time zone 'Africa/Accra'
  )::date

    or p_action is null

  then

    return 'changed';

  end if;


  -- CHECK IF ALREADY SERVING AN APPOINTMENT

  busy := exists (

    select 1

    from public.appointments

    where worker_id = p_worker

      and status = 'confirmed'

      and serving_at is not null

  );


  -- ===================================================
  -- LIVE QUEUE MANAGEMENT
  -- ===================================================

  if p_kind = 'A' then

    -- Validate allowed ticket transitions.

    if not (

      (
        q.status = 'waiting'
        and p_action = 'called'
      )

      or

      (
        q.status = 'called'
        and p_action in ('serving', 'missed')
      )

      or

      (
        q.status = 'serving'
        and p_action = 'completed'
      )

    ) then

      return 'changed';

    end if;


    -- Prevent skipping waiting customers.

    if p_action = 'called' and exists (

      select 1

      from public.queue_tickets

      where worker_id = p_worker

        and ticket_day = p_day

        and (

          status in ('called', 'serving')

          or (

            status = 'waiting'

            and ticket_no < p_num

          )

        )

    ) then

      return 'order';

    end if;


    -- Check working hours and availability.

    if p_action in ('called', 'serving') then

      if not exists (

        select 1

        from public.service_team

        where worker_id = p_worker

          and service_id = q.service_id

          and status = 'Available'

      ) then

        return 'off';

      end if;


      -- Protect scheduled appointments.

      if busy or exists (

        select 1

        from public.appointments

        where status = 'confirmed'

          and (

            worker_id = p_worker

            or customer_id = q.customer_id

          )

          and starts_at <
            stamp + make_interval(mins => q.minutes)

          and ends_at > stamp

      ) then

        return 'conflict';

      end if;

    end if;


    -- Update ticket and record service times.

    update public.queue_tickets

    set

      status = p_action,

      called_at = case

        when p_action = 'called'
          then stamp

        else called_at

      end,

      started_at = case

        when p_action = 'serving'
          then stamp

        else started_at

      end,

      closed_at = case

        when p_action in ('completed', 'missed')
          then stamp

        else closed_at

      end

    where id = q.id;


    return 'ok';

  end if;


  -- ===================================================
  -- COMPLETE AN APPOINTMENT
  -- ===================================================

  if p_kind = 'B'

    and p_action = 'complete'

    and a.serving_at is not null

  then

    update public.appointments

    set status = 'completed'

    where id = a.id;

    return 'ok';

  end if;


  -- ===================================================
  -- MARK AN ABSENT APPOINTMENT CUSTOMER
  -- ===================================================

  if p_kind = 'B'

    and p_action = 'missed'

    and a.checked_in_at is null

    and stamp >= a.ends_at

  then

    update public.appointments

    set status = 'no_show'

    where id = a.id;

    return 'ok';

  end if;


  -- ===================================================
  -- PREVENT SIMULTANEOUS SERVICES
  -- ===================================================

  if busy or exists (

    select 1

    from public.queue_tickets

    where worker_id = p_worker

      and ticket_day = p_day

      and status in ('called', 'serving')

  ) then

    return 'busy';

  end if;


  -- ===================================================
  -- TAKE A BREAK OR RESUME WORK
  -- ===================================================

  if p_kind = 'shift' and (

    (
      setting = 'Auto'
      and p_action = 'On break'
    )

    or

    (
      setting = 'On break'
      and p_action = 'Auto'
    )

  ) then

    update public.workers

    set

      day_mode = p_action,

      mode_date = p_day

    where id = p_worker;

    return 'ok';

  end if;


  -- ===================================================
  -- START A CHECKED-IN APPOINTMENT
  -- ===================================================

  if p_kind = 'B'

    and p_action = 'start'

    and a.checked_in_at is not null

    and a.serving_at is null

    and stamp >= a.starts_at

    and stamp < a.ends_at

  then

    if setting <> 'Auto' then
      return 'off';
    end if;

    update public.appointments

    set serving_at = stamp

    where id = a.id;

    return 'ok';

  end if;


  return 'changed';

end;
$$;


-- =====================================================
-- PROTECT WORKER OPERATIONAL FUNCTIONS
-- =====================================================

revoke all on function public.worker_action(
  uuid,
  date,
  text,
  integer,
  text,
  text
)

from public, anon, authenticated;


grant execute on function public.worker_action(
  uuid,
  date,
  text,
  integer,
  text,
  text
)

to authenticated;


-- REFRESH SUPABASE API CACHE

notify pgrst, 'reload schema';

commit;


-- VERIFY FUNCTION AND PERMISSIONS

select

  to_regprocedure(
    'public.worker_action(uuid,date,text,integer,text,text)'
  )::text as function_name,

  has_function_privilege(
    'authenticated',
    'public.worker_action(uuid,date,text,integer,text,text)',
    'execute'
  ) as can_run;