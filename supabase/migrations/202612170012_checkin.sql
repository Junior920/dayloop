begin;

-- =====================================================
-- DAYLOOP APPOINTMENT CHECK-IN SYSTEM
-- =====================================================

-- 1. STORE ARRIVAL AND SERVICE TIMES

alter table public.appointments
  add column checked_in_at timestamptz,
  add column serving_at timestamptz,
  add check (
    serving_at is null
    or checked_in_at is not null
  );


-- 2. PREVENT A WORKER FROM SERVING TWO APPOINTMENTS

create unique index one_serving_visit
on public.appointments(worker_id)
where status = 'confirmed'
  and serving_at is not null;


-- 3. PROTECT CHECKED-IN APPOINTMENTS

create function public.guard_arrival()
returns trigger
language plpgsql
set search_path = ''
as $$
begin

  if old.checked_in_at is not null and (
    new.starts_at <> old.starts_at
    or new.status in ('cancelled', 'no_show')
  ) then
    return null;
  end if;

  return new;

end;
$$;


create trigger protect_arrival
before update on public.appointments
for each row
execute function public.guard_arrival();


-- 4. APPOINTMENT CHECK-IN AND SERVICE MANAGEMENT

create function public.visit_step(
  p_id uuid,
  p_expected timestamptz,
  p_step text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare

  v public.appointments%rowtype;

  boss boolean;

  stamp timestamptz;

begin

  -- Load and lock the appointment.

  select a.* into v

  from public.appointments a

  join public.branches br
    on br.id = a.branch_id

  join public.businesses b
    on b.id = br.business_id

  where a.id = p_id
    and a.status = 'confirmed'
    and a.starts_at = p_expected

    and (
      a.customer_id = auth.uid()
      or b.owner_id = auth.uid()
    )

  for update of a;

  if not found then
    return false;
  end if;


  -- Verify business ownership.

  boss := exists (

    select 1

    from public.branches br

    join public.businesses b
      on b.id = br.business_id

    where br.id = v.branch_id
      and b.owner_id = auth.uid()

  );


  -- Coordinate appointment and queue actions.

  perform 1
  from public.workers
  where id = v.worker_id
  for update;

  stamp := clock_timestamp();


  -- CUSTOMER OR OWNER CHECK-IN

  if p_step = 'arrive'

    and v.checked_in_at is null

    and stamp >= v.starts_at - interval '15 minutes'

    and stamp < v.ends_at

  then

    update public.appointments

    set checked_in_at = stamp

    where id = v.id;


  -- OWNER STARTS SERVICE

  elsif boss

    and p_step = 'start'

    and v.checked_in_at is not null

    and v.serving_at is null

    and stamp >= v.starts_at

    and stamp < v.ends_at

    and not exists (

      select 1

      from public.queue_tickets

      where worker_id = v.worker_id

        and status in ('called', 'serving')

        and ticket_day = (
          stamp at time zone 'Africa/Accra'
        )::date

    )

    and not exists (

      select 1

      from public.appointments

      where worker_id = v.worker_id

        and status = 'confirmed'

        and serving_at is not null

    )

  then

    update public.appointments

    set serving_at = stamp

    where id = v.id;


  -- OWNER COMPLETES SERVICE

  elsif boss

    and p_step = 'complete'

    and v.serving_at is not null

  then

    update public.appointments

    set status = 'completed'

    where id = v.id;


  -- REJECT INVALID ACTIONS

  else

    return false;

  end if;

  return true;

end;
$$;


-- 5. PROTECT THE FUNCTION

revoke all on function public.visit_step(
  uuid,
  timestamptz,
  text
)
from public, anon, authenticated;

grant execute on function public.visit_step(
  uuid,
  timestamptz,
  text
)
to authenticated;


-- 6. PROTECT WORKERS ALREADY SERVING APPOINTMENTS

create function public.guard_busy_worker()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin

  if new.status in ('called', 'serving')

    and exists (

      select 1

      from public.appointments

      where worker_id = new.worker_id

        and status = 'confirmed'

        and serving_at is not null

    )

  then

    raise exception 'Finish the active appointment first';

  end if;

  return new;

end;
$$;


create trigger check_busy_worker
before update of status
on public.queue_tickets
for each row
execute function public.guard_busy_worker();


commit;