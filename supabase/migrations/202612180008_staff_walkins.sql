begin;

-- STAFF WALK-IN AND FAMILY REGISTRATION

create function public.staff_walkins(
  p_branch uuid,
  p_day date,
  p_request uuid,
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

  offer record;

  phone text := replace(
    coalesce(p_phone, ''),
    ' ',
    ''
  );

  names text[];

  last_no integer;

begin

  -- VERIFY STAFF ACCESS

  perform 1
  from public.branch_roles

  where branch_id = p_branch
    and user_id = auth.uid()
    and role in ('manager', 'receptionist')

  for share;

  if not found then
    return 'denied';
  end if;


  -- VALIDATE PHONE AND GROUP SIZE

  if p_request is null

    or phone !~ '^(0|[+]233)[1-9][0-9]{8}$'

    or coalesce(
      cardinality(p_names),
      0
    ) not between 1 and 10

  then
    return 'invalid';
  end if;

  phone := '+233' || right(phone, 9);


  -- NORMALISE CUSTOMER NAMES

  names := array(

    select btrim(
      regexp_replace(
        n,
        '[[:space:]]+',
        ' ',
        'g'
      )
    )

    from unnest(p_names) n

  );

  if exists (

    select 1
    from unnest(names) n

    where n is null
      or length(n) not between 2 and 80

  ) then

    return 'invalid';

  end if;


  -- PREVENT REPEATED NAMES

  if (

    select count(distinct lower(n))
    from unnest(names) n

  ) <> cardinality(names)

  then

    return 'duplicate';

  end if;


  -- VERIFY BRANCH QUEUE

  perform 1
  from public.branches

  where id = p_branch
    and queue_open_date = p_day

  for update;

  if not found

    or p_day is distinct from (
      clock_timestamp() at time zone 'Africa/Accra'
    )::date

  then

    return 'closed';

  end if;


  -- PREVENT DUPLICATE SUBMISSIONS

  if exists (

    select 1
    from public.queue_tickets
    where desk_request = p_request

  ) then

    return 'retry';

  end if;


  -- VERIFY SERVICE, WORKER AND PRICE

  select *
  into offer

  from public.queue_options

  where branch_id = p_branch
    and service_id = p_service
    and worker_id = p_worker
    and price_pesewas = p_price;

  if not found then
    return 'unavailable';
  end if;


  -- CHECK EXISTING ACTIVE TICKETS

  if exists (

    select 1
    from public.queue_tickets q

    where q.branch_id = p_branch

      and q.ticket_day = p_day

      and q.customer_phone = phone

      and q.status in (
        'waiting',
        'called',
        'serving'
      )

      and lower(
        btrim(
          regexp_replace(
            q.customer_name,
            '[[:space:]]+',
            ' ',
            'g'
          )
        )
      ) in (
        select lower(n)
        from unnest(names) n
      )

  ) then

    return 'duplicate';

  end if;


  -- GET LAST TICKET NUMBER

  select coalesce(max(ticket_no), 0)
  into last_no

  from public.queue_tickets

  where branch_id = p_branch
    and ticket_day = p_day;


  -- ISSUE INDIVIDUAL TICKETS

  insert into public.queue_tickets (
    branch_id,
    service_id,
    worker_id,
    ticket_day,
    ticket_no,
    customer_name,
    customer_phone,
    summary,
    price_pesewas,
    minutes,
    desk_request
  )

  select

    p_branch,
    p_service,
    p_worker,
    p_day,
    last_no + i,
    n,
    phone,
    offer.summary,
    p_price,
    offer.minutes,

    case
      when i = 1 then p_request
      else gen_random_uuid()
    end

  from unnest(names)
  with ordinality as people(n, i);


  -- RETURN ISSUED TICKET NUMBERS

  return 'Tickets issued · ' || (

    select string_agg(

      'A' || lpad(
        v::text,
        greatest(3, length(v::text)),
        '0'
      ),

      ', ' order by v
    )

    from generate_series(
      last_no + 1,
      last_no + cardinality(names)
    ) v

  );

end;
$$;


-- FUNCTION PERMISSIONS

revoke all on function
public.staff_walkins(
  uuid, date, uuid, uuid,
  uuid, integer, text[], text
)
from public, anon, authenticated;

grant execute on function
public.staff_walkins(
  uuid, date, uuid, uuid,
  uuid, integer, text[], text
)
to authenticated;

notify pgrst, 'reload schema';

commit;


-- VERIFY INSTALLATION

select

  to_regprocedure(
    'public.staff_walkins(uuid,date,uuid,uuid,uuid,integer,text[],text)'
  )::text as function_name,

  has_function_privilege(
    'authenticated',
    'public.staff_walkins(uuid,date,uuid,uuid,uuid,integer,text[],text)',
    'execute'
  ) as can_run;