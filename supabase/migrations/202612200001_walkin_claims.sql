begin;

-- PRIVATE WALK-IN CLAIM CODES

create table public.walkin_claims (
  digest bytea primary key,
  tickets uuid[] not null,
  expires timestamptz not null
);

alter table public.walkin_claims
enable row level security;

revoke all on public.walkin_claims
from public, anon, authenticated;

-- ISSUE WALK-IN TICKETS AND CLAIM CODE

create function public.issue_claim(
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
  result text;
  ids uuid[];
  raw text;
  code text;

begin

  -- USE EXISTING WALK-IN REGISTRATION

  result := public.staff_walkins(
    p_branch,
    p_day,
    p_request,
    p_service,
    p_worker,
    p_price,
    p_names,
    p_phone
  );

  if result is null
    or result not like 'Tickets issued%'
  then
    return result;
  end if;

  -- IDENTIFY THIS FAMILY'S TICKETS

  select array_agg(
    q.id order by q.ticket_no
  )
  into ids

  from public.queue_tickets first_ticket

  join public.queue_tickets q
    on q.branch_id = first_ticket.branch_id
    and q.ticket_day = first_ticket.ticket_day

    and q.ticket_no >= first_ticket.ticket_no

    and q.ticket_no <
      first_ticket.ticket_no + cardinality(p_names)

    and q.customer_phone =
      first_ticket.customer_phone

  where first_ticket.desk_request = p_request
    and first_ticket.branch_id = p_branch
    and first_ticket.ticket_day = p_day
    and q.customer_id is null
    and q.desk_request is not null;

  if cardinality(ids)
    is distinct from cardinality(p_names)
  then
    raise exception 'Ticket batch mismatch';
  end if;

  -- GENERATE PRIVATE CODE

  raw := upper(
    replace(gen_random_uuid()::text, '-', '')
  );

  code := left(raw,12) || right(raw,4);

  -- REMOVE EXPIRED CODES

  delete from public.walkin_claims
  where expires <= now();

  -- SAVE HASHED CODE

  insert into public.walkin_claims
  values (
    sha256(convert_to(code,'UTF8')),
    ids,
    now() + interval '10 minutes'
  );

  return result ||
    ' · Private code (10 min) ' ||
    left(code,4) || '-' ||
    substr(code,5,4) || '-' ||
    substr(code,9,4) || '-' ||
    right(code,4);

end;
$$;

-- CUSTOMER CLAIMS WALK-IN TICKETS

create function public.claim_walkin(
  p_code text,
  p_phone text
)

returns text
language plpgsql
security definer
set search_path = ''

as $$
declare

  me uuid := auth.uid();

  code text := upper(
    translate(p_code,' -','')
  );

  phone text := replace(p_phone,' ','');

  batch public.walkin_claims%rowtype;

  total integer;

begin

  -- VALIDATE INPUT

  if me is null

    or coalesce(code,'')
      !~ '^[A-F0-9]{16}$'

    or coalesce(phone,'')
      !~ '^(0|[+]233)[1-9][0-9]{8}$'

  then
    return 'invalid';
  end if;

  -- LOCK CLAIM TO PREVENT REUSE

  select *
  into batch

  from public.walkin_claims

  where digest = sha256(
    convert_to(code,'UTF8')
  )

  for update;

  if not found
    or batch.expires <= clock_timestamp()
  then
    return 'invalid';
  end if;

  -- LINK ACTIVE TICKETS TO ACCOUNT

  update public.queue_tickets

  set customer_id = me

  where id = any(batch.tickets)

    and customer_id is null

    and customer_phone =
      '+233' || right(phone,9)

    and ticket_day =
      (now() at time zone 'Africa/Accra')::date

    and status in (
      'waiting',
      'called',
      'serving'
    );

  get diagnostics total = row_count;

  -- REQUIRE THE ENTIRE FAMILY TO BE ELIGIBLE

  if total <> cardinality(batch.tickets) then

    raise exception using
      errcode = 'P1001',
      message = 'Batch unavailable';

  end if;

  -- DESTROY USED CLAIM CODE

  delete from public.walkin_claims
  where digest = batch.digest;

  return 'ok';

exception

  when sqlstate 'P1001' then
    return 'invalid';

  when unique_violation then
    return 'duplicate';

end;
$$;

-- DATABASE PERMISSIONS

revoke all on function public.issue_claim(
  uuid,date,uuid,uuid,uuid,integer,text[],text
)
from public, anon;

grant execute on function public.issue_claim(
  uuid,date,uuid,uuid,uuid,integer,text[],text
)
to authenticated;

revoke all on function
public.claim_walkin(text,text)
from public, anon;

grant execute on function
public.claim_walkin(text,text)
to authenticated;

notify pgrst, 'reload schema';

commit;