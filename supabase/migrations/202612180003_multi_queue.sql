begin;

-- =====================================================
-- DAYLOOP MULTI-CUSTOMER QUEUE MANAGEMENT
-- =====================================================

-- 1. STORE PROCESSING TIMERS

alter table public.queue_tickets

  add column processing_until timestamptz;


-- 2. ENFORCE WORKER CAPACITY

create function public.check_queue_capacity()

returns trigger

language plpgsql

security definer

set search_path = ''

as $$

declare

  w public.workers%rowtype;

  active_count int;

  hands int;

  called_count int;

begin

  -- Clear processing timers when service ends.

  if new.status <> 'serving' then

    new.processing_until := null;

  end if;


  if new.status not in ('called', 'serving') then

    return new;

  end if;


  -- Lock worker capacity during changes.

  select * into strict w

  from public.workers

  where id = new.worker_id

  for update;


  -- Count active customers.

  select

    count(*),

    count(*) filter (
      where status = 'serving'
        and processing_until is null
    ),

    count(*) filter (
      where status = 'called'
    )

  into active_count, hands, called_count

  from public.queue_tickets

  where worker_id = w.id

    and ticket_day = new.ticket_day

    and id <> new.id

    and status in ('called', 'serving');


  -- Prevent exceeding customer capacity.

  if new.status = 'called' and (

    active_count >= w.max_customers

    or (
      called_count > 0
      and not w.allow_batch_calls
    )

  ) then

    raise exception 'Capacity reached';

  end if;


  -- Protect hands-on service limits.

  if new.status = 'serving'

    and new.processing_until is null

    and hands > 0

    and not w.allow_parallel

  then

    raise exception 'Another service is hands-on';

  end if;


  return new;

end;
$$;


create trigger enforce_queue_capacity

before insert or update of status, processing_until

on public.queue_tickets

for each row

execute function public.check_queue_capacity();


-- =====================================================
-- 3. PROTECT EXISTING ACTIVE CUSTOMERS
-- =====================================================

create function public.guard_capacity_change()

returns trigger

language plpgsql

security definer

set search_path = ''

as $$

begin

  if exists (

    select 1

    from public.queue_tickets

    where worker_id = new.id

      and ticket_day = (
        now() at time zone 'Africa/Accra'
      )::date

      and status in ('called', 'serving')

    having count(*) > new.max_customers

      or (

        not new.allow_parallel

        and count(*) filter (

          where status = 'serving'

            and processing_until is null

        ) > 1

      )

      or (

        not new.allow_batch_calls

        and count(*) filter (

          where status = 'called'

        ) > 1

      )

      or (

        not new.allow_processing

        and count(processing_until) > 0

      )

  ) then

    raise exception
      'Finish active tickets before reducing capacity';

  end if;

  return new;

end;
$$;


create trigger protect_capacity_change

before update of

  max_customers,

  allow_parallel,

  allow_batch_calls,

  allow_processing

on public.workers

for each row

execute function public.guard_capacity_change();


-- =====================================================
-- 4. REPLACE THE OLD SINGLE-CUSTOMER RESTRICTION
-- =====================================================

drop index public.one_current_customer;


-- =====================================================
-- 5. MULTIPLE CUSTOMER CALLING AND PROCESSING
-- =====================================================

create function public.queue_work(

  p_worker uuid,

  p_day date,

  p_num integer,

  p_action text,

  p_value integer

)

returns text

language plpgsql

security definer

set search_path = ''

as $$

declare

  w public.workers%rowtype;

  t public.queue_tickets%rowtype;

  stamp timestamptz;

  ids uuid[] := '{}';

  duration int := 0;

begin

  -- Verify business owner or assigned worker.

  select x.* into w

  from public.workers x

  join public.branches br
    on br.id = x.branch_id

  join public.businesses b
    on b.id = br.business_id

  where x.id = p_worker

    and x.active

    and (

      b.owner_id = auth.uid()

      or exists (

        select 1

        from public.branch_roles r

        where r.worker_id = x.id

          and r.user_id = auth.uid()

          and r.role = 'worker'

      )

    )

  for update of x;


  if not found then

    return 'changed';

  end if;


  stamp := clock_timestamp();


  -- Ensure ticket belongs to today.

  if p_day is distinct from (
    stamp at time zone 'Africa/Accra'
  )::date

  then

    return 'changed';

  end if;


  -- ===================================================
  -- CALL ONE OR MULTIPLE CUSTOMERS
  -- ===================================================

  if p_action = 'call' then

    if p_value is null

      or p_value not between 1 and w.max_customers

      or (
        p_value > 1
        and not w.allow_batch_calls
      )

    then

      return 'limit';

    end if;


    -- Select customers in their original queue order.

    for t in

      select *

      from public.queue_tickets

      where worker_id = w.id

        and ticket_day = p_day

        and status = 'waiting'

      order by ticket_no

      limit p_value

      for update nowait

    loop

      -- Protect against outdated dashboard information.

      if cardinality(ids) = 0

        and t.ticket_no is distinct from p_num

      then

        return 'changed';

      end if;


      -- Check availability and working hours.

      if not exists (

        select 1

        from public.service_team

        where worker_id = w.id

          and service_id = t.service_id

          and status = 'Available'

      ) then

        return 'off';

      end if;


      ids := array_append(ids, t.id);

      duration := duration + t.minutes;

    end loop;


    if cardinality(ids) <> p_value then

      return 'changed';

    end if;


    -- Protect existing appointments.

    if exists (

      select 1

      from public.appointments a

      where a.status = 'confirmed'

        and (

          a.worker_id = w.id

          or a.customer_id in (

            select customer_id

            from public.queue_tickets

            where id = any(ids)

          )

        )

        and (

          a.serving_at is not null

          or (

            a.starts_at <
              stamp + make_interval(mins => duration)

            and a.ends_at > stamp

          )

        )

    ) then

      return 'conflict';

    end if;


    -- Call the selected customers.

    update public.queue_tickets

    set

      status = 'called',

      called_at = stamp

    where id = any(ids);


    return 'ok';

  end if;


  -- ===================================================
  -- PROCESSING TIMER MANAGEMENT
  -- ===================================================

  select * into t

  from public.queue_tickets

  where worker_id = w.id

    and ticket_day = p_day

    and ticket_no = p_num

    and status = 'serving'

  for update nowait;


  if not found then

    return 'changed';

  end if;


  -- RESUME SERVICE

  if p_action = 'resume'

    and t.processing_until is not null

  then

    update public.queue_tickets

    set processing_until = null

    where id = t.id;


  -- START OR EXTEND PROCESSING

  elsif w.allow_processing

    and p_value between 1 and 180

    and (

      (

        p_action = 'process'

        and t.processing_until is null

      )

      or

      (

        p_action = 'extend'

        and t.processing_until is not null

      )

    )

  then

    update public.queue_tickets

    set processing_until =

      greatest(
        stamp,
        t.processing_until
      )

      + make_interval(mins => p_value)

    where id = t.id;


  else

    return 'changed';

  end if;


  return 'ok';


exception

  when lock_not_available then

    return 'changed';

  when raise_exception then

    return 'busy';

end;
$$;


-- =====================================================
-- 6. PROTECT MULTI-CUSTOMER OPERATIONS
-- =====================================================

revoke all on function public.queue_work(
  uuid,
  date,
  integer,
  text,
  integer
)

from public, anon, authenticated;


grant execute on function public.queue_work(
  uuid,
  date,
  integer,
  text,
  integer
)

to authenticated;


-- REFRESH SUPABASE API CACHE

notify pgrst, 'reload schema';

commit;


-- =====================================================
-- 7. VERIFY INSTALLATION
-- =====================================================

select

  to_regprocedure(
    'public.queue_work(uuid,date,integer,text,integer)'
  )::text as function_name,

  has_function_privilege(
    'authenticated',
    'public.queue_work(uuid,date,integer,text,integer)',
    'execute'
  ) as can_run;