begin;

create or replace function public.schedule_slots(
  p_service uuid,
  p_day date,
  p_worker uuid,
  p_ignore uuid
)
returns table (
  starts_at timestamptz,
  ends_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with eligible as (
    select
      w.id,
      h.opens,
      h.closes,
      h.pause_from,
      h.pause_to,
      make_interval(mins => s.minutes) as duration
    from public.services s

    join public.worker_services ws
      on ws.service_id = s.id

    join public.workers w
      on w.id = ws.worker_id
      and w.branch_id = s.branch_id

    join public.branches br
      on br.id = s.branch_id

    join public.businesses b
      on b.id = br.business_id

    join public.worker_hours h
      on h.worker_id = w.id
      and h.weekday = extract(isodow from p_day)

    where s.id = p_service
      and s.active
      and w.active
      and w.listed
      and b.public_slug is not null
      and h.opens is not null
      and (p_worker is null or w.id = p_worker)

      and p_day between
        (now() at time zone 'Africa/Accra')::date
        and (now() at time zone 'Africa/Accra')::date + 30

      and not (
        w.mode_date is not distinct from p_day
        and p_day = (now() at time zone 'Africa/Accra')::date
        and w.day_mode = 'Unavailable'
      )
  ),

  candidates as (
    select
      e.id,
      x at time zone 'Africa/Accra' as start_time,
      (x + e.duration) at time zone 'Africa/Accra' as end_time

    from eligible e

    cross join lateral generate_series(
      p_day + e.opens,
      p_day + e.closes - e.duration,
      interval '15 minutes'
    ) as times(x)

    where e.pause_from is null
      or x + e.duration <= p_day + e.pause_from
      or x >= p_day + e.pause_to
  )

  select distinct
    c.start_time,
    c.end_time
  from candidates c

  where c.start_time > now()

    -- Prevent overlapping confirmed appointments.

    and not exists (
      select 1
      from public.appointments a
      where a.status = 'confirmed'
        and a.id is distinct from p_ignore
        and (
          a.worker_id = c.id
          or a.customer_id = auth.uid()
        )
        and a.starts_at < c.end_time
        and a.ends_at > c.start_time
    )

    -- Prevent overlapping live queue services.

    and not exists (
      select 1
      from public.queue_tickets q

      where q.ticket_day = p_day
        and p_day = (
          now() at time zone 'Africa/Accra'
        )::date

        and q.status in ('called', 'serving')

        and (
          q.worker_id = c.id
          or q.customer_id = auth.uid()
        )

        and c.start_time < case

          when q.status = 'called'
            or q.started_at is null
          then
            now() + make_interval(mins => q.minutes)

          when q.started_at
            + make_interval(mins => q.minutes) <= now()
          then
            now() + interval '15 minutes'

          else
            q.started_at + make_interval(mins => q.minutes)

        end
    );
$$;

-- Keep the internal scheduling function private.

revoke all on function
  public.schedule_slots(uuid, date, uuid, uuid)
from public, anon, authenticated;


-- Appointment availability.

create or replace function public.available_slots(
  p_service uuid,
  p_day date,
  p_worker uuid default null
)
returns table (
  starts_at timestamptz,
  ends_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select *
  from public.schedule_slots(
    p_service,
    p_day,
    p_worker,
    null
  )
  order by 1;
$$;


-- Appointment rescheduling availability.

create or replace function public.move_slots(
  p_id uuid,
  p_day date
)
returns table (
  starts_at timestamptz,
  ends_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    t.starts_at,
    t.ends_at

  from public.appointments a

  join public.branches br
    on br.id = a.branch_id

  join public.businesses b
    on b.id = br.business_id

  cross join lateral public.schedule_slots(
    a.service_id,
    p_day,
    a.worker_id,
    a.id
  ) t

  where a.id = p_id
    and a.customer_id = auth.uid()
    and a.status = 'confirmed'
    and a.starts_at > now()
    and b.bookings_open
    and t.starts_at <> a.starts_at

    and t.ends_at - t.starts_at
      = a.ends_at - a.starts_at

  order by 1;
$$;

commit;