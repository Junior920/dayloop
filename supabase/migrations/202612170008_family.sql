begin;

-- REMOVE THE PREVIOUS ONE-TICKET-PER-ACCOUNT RULE

drop index public.one_live_ticket;

-- PREVENT DUPLICATE ACTIVE NAMES
-- UNDER THE SAME CUSTOMER ACCOUNT

create unique index one_active_name

on public.queue_tickets(
  customer_id,
  ticket_day,

  lower(
    btrim(
      regexp_replace(
        customer_name,
        '[[:space:]]+',
        ' ',
        'g'
      )
    )
  )
)

where customer_id is not null

  and status in (
    'waiting',
    'called',
    'serving'
  );

-- REGISTER ONE OR MULTIPLE CUSTOMERS

create function public.join_family(

  p_service uuid,
  p_worker uuid,
  p_price integer,
  p_names text[],
  p_phone text

)

returns text

language plpgsql
security definer
set search_path = ''

as $$

declare

  me uuid := auth.uid();

  d date :=
    (now() at time zone 'Africa/Accra')::date;

  phone text :=
    replace(coalesce(p_phone,''),' ','');

  branch uuid;

  offer record;

  num integer;

begin

  -- VALIDATE ACCOUNT AND PHONE NUMBER

  if me is null

    or phone !~
      '^(0|[+]233)[1-9][0-9]{8}$'

    or coalesce(cardinality(p_names),0) = 0

  then

    return 'invalid';

  end if;

  -- VALIDATE EACH CUSTOMER NAME

  if exists (

    select 1

    from unnest(p_names) n

    where n is null

      or length(btrim(n))
        not between 2 and 80

  )

  then

    return 'invalid';

  end if;

  -- PREVENT SIMULTANEOUS DUPLICATE REQUESTS

  perform pg_advisory_xact_lock(
    hashtextextended(me::text,0)
  );

  -- VERIFY AND LOCK THE BRANCH

  select br.id into branch

  from public.branches br

  join public.services s
    on s.branch_id = br.id

  where s.id = p_service

    and br.queue_open_date = d

  for update of br;

  if not found then

    return 'closed';

  end if;

  -- SELECT AN ELIGIBLE WORKER

  select o.* into offer

  from public.queue_options o

  where o.branch_id = branch

    and o.service_id = p_service

    and o.price_pesewas = p_price

    and (
      p_worker is null
      or o.worker_id = p_worker
    )

  order by (

    select count(*)

    from public.queue_tickets q

    where q.worker_id = o.worker_id

      and q.ticket_day = d

      and q.status in (
        'waiting',
        'called',
        'serving'
      )

  ), o.worker_id

  limit 1;

  if not found then

    return 'closed';

  end if;

  -- FIND THE LAST TICKET NUMBER

  select coalesce(max(ticket_no),0)

  into num

  from public.queue_tickets

  where branch_id = branch

    and ticket_day = d;

  -- GENERATE INDIVIDUAL TICKETS

  insert into public.queue_tickets (

    customer_id,
    branch_id,
    service_id,
    worker_id,
    ticket_day,
    ticket_no,
    customer_name,
    customer_phone,
    summary,
    price_pesewas,
    minutes

  )

  select

    me,

    branch,

    p_service,

    offer.worker_id,

    d,

    num + i,

    btrim(n),

    '+233' || right(phone,9),

    offer.summary,

    offer.price_pesewas,

    offer.minutes

  from unnest(p_names)
    with ordinality as people(n,i);

  return 'ok';

exception

  when unique_violation then

    return 'duplicate';

end;

$$;

-- RETRIEVE ALL OF THE CUSTOMER'S TICKETS

create function public.family_progress()

returns setof jsonb

language plpgsql
stable
security definer
set search_path = ''

as $$

declare

  t public.queue_tickets%rowtype;

  r record;

  h public.worker_hours%rowtype;

  d date :=
    (now() at time zone 'Africa/Accra')::date;

  cursor_at timestamptz := now();

  blocked_until timestamptz;

  duration interval;

  ahead integer;

  serving integer;

  eta integer;

begin

  for t in

    select *

    from public.queue_tickets

    where customer_id = auth.uid()

      and ticket_day = d

    order by

      (
        status in (
          'waiting',
          'called',
          'serving'
        )
      ) desc,

      created_at,

      ticket_no

  loop

    -- RESET CALCULATIONS FOR EACH PERSON

    cursor_at := now();

    ahead := null;

    serving := null;

    eta := null;

    if t.status = 'waiting' then

      -- COUNT PEOPLE AHEAD

      select

        count(*),

        max(ticket_no)
          filter (where status = 'serving')

      into ahead, serving

      from public.queue_tickets

      where worker_id = t.worker_id

        and ticket_day = d

        and ticket_no < t.ticket_no

        and status in (
          'waiting',
          'called',
          'serving'
        );

      -- LOAD WORKER SCHEDULE

      select * into h

      from public.worker_hours

      where worker_id = t.worker_id

        and weekday =
          extract(isodow from d);

      -- CALCULATE WAITING TIME

      for r in

        select *

        from public.queue_tickets

        where worker_id = t.worker_id

          and ticket_day = d

          and ticket_no <= t.ticket_no

          and status in (
            'waiting',
            'called',
            'serving'
          )

        order by ticket_no

      loop

        duration :=
          make_interval(mins => r.minutes);

        -- SERVICE ALREADY IN PROGRESS

        if r.status = 'serving' then

          cursor_at :=
            r.started_at + duration;

          exit when cursor_at is null
            or cursor_at <= now();

          continue;

        end if;

        -- CHECK WORKER AVAILABILITY

        exit when not exists (

          select 1

          from public.service_team s

          where s.worker_id = t.worker_id

            and s.service_id = r.service_id

            and s.status = 'Available'

        );

        -- ACCOUNT FOR APPOINTMENTS AND BREAKS

        loop

          select max(finish)

          into blocked_until

          from (

            select ends_at as finish

            from public.appointments

            where status = 'confirmed'

              and worker_id = t.worker_id

              and starts_at <
                cursor_at + duration

              and ends_at > cursor_at

            union all

            select

              (d + h.pause_to)
                at time zone 'Africa/Accra'

            where

              (
                (d + h.pause_from)
                at time zone 'Africa/Accra'
              ) < cursor_at + duration

              and

              (
                (d + h.pause_to)
                at time zone 'Africa/Accra'
              ) > cursor_at

          ) busy;

          exit when blocked_until is null;

          cursor_at := blocked_until;

        end loop;

        -- CHECK CLOSING TIME

        exit when cursor_at + duration >

          (
            (d + h.closes)
            at time zone 'Africa/Accra'
          );

        -- CALCULATE THIS PERSON'S ESTIMATE

        if r.id = t.id then

          eta := ceil(

            extract(
              epoch from cursor_at - now()
            ) / 60

          )::integer;

          exit;

        end if;

        cursor_at :=
          cursor_at + duration;

      end loop;

    end if;

    -- RETURN EACH INDIVIDUAL TICKET

    return next jsonb_build_object(

      'customer_name', t.customer_name,

      'id', t.id,

      'ticket_no', t.ticket_no,

      'summary', t.summary,

      'price_pesewas', t.price_pesewas,

      'status', t.status,

      'ahead', ahead,

      'serving', serving,

      'eta', eta,

      'minutes', t.minutes,

      'elapsed',

        floor(

          extract(
            epoch from now() - t.started_at
          ) / 60

        ),

      'checked_at', now()

    );

  end loop;

end;

$$;

-- FUNCTION PERMISSIONS

revoke all on function

  public.join_family(
    uuid,uuid,integer,text[],text
  ),

  public.family_progress()

from public, anon, authenticated;

grant execute on function

  public.join_family(
    uuid,uuid,integer,text[],text
  ),

  public.family_progress()

to authenticated;

commit;