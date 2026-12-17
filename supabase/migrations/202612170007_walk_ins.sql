begin;

-- SUPPORT WALK-IN CUSTOMERS

alter table public.queue_tickets

  alter column customer_id drop not null,

  add column desk_request uuid unique,

  add column replaces uuid unique
    references public.queue_tickets(id),

  add constraint walk_in_source
    check (
      customer_id is not null
      or desk_request is not null
    );

-- MISSED CUSTOMERS FOR TODAY

create view public.missed_today
with (security_barrier = true) as

select

  q.id,
  b.id as shop,
  q.ticket_no,
  q.customer_name,
  q.summary

from public.queue_tickets q

join public.branches br
  on br.id = q.branch_id

join public.businesses b
  on b.id = br.business_id

where b.owner_id = auth.uid()

  and q.status = 'missed'

  and q.ticket_day =
    (now() at time zone 'Africa/Accra')::date

  and not exists (

    select 1

    from public.queue_tickets n

    where n.replaces = q.id

  );

revoke all on public.missed_today
from public, anon, authenticated;

grant select on public.missed_today
to authenticated;

-- REGISTER WALK-INS AND RESTORE MISSED TICKETS

create function public.desk_ticket(

  p_shop uuid,
  p_request uuid,
  p_service uuid,
  p_worker uuid,
  p_price integer,
  p_name text,
  p_phone text,
  p_old uuid

)

returns integer

language plpgsql
security definer
set search_path = ''

as $$

declare

  old_ticket public.queue_tickets%rowtype;

  offer record;

  branch uuid;

  d date :=
    (now() at time zone 'Africa/Accra')::date;

  num integer;

begin

  -- VERIFY BUSINESS OWNERSHIP

  if p_request is null

    or not exists (

      select 1

      from public.businesses

      where id = p_shop

        and owner_id = auth.uid()

    )

  then

    return null;

  end if;

  -- CHECK FOR MISSED CUSTOMER

  if p_old is not null then

    select q.* into old_ticket

    from public.queue_tickets q

    join public.branches br
      on br.id = q.branch_id

    where q.id = p_old

      and br.business_id = p_shop

      and q.status = 'missed'

      and q.ticket_day = d;

    if not found then
      return null;
    end if;

    p_service := old_ticket.service_id;

    p_worker := old_ticket.worker_id;

    p_price := old_ticket.price_pesewas;

    p_name := old_ticket.customer_name;

    p_phone := old_ticket.customer_phone;

  end if;

  -- VALIDATE CUSTOMER DETAILS

  p_name :=
    btrim(coalesce(p_name,''));

  p_phone :=
    replace(coalesce(p_phone,''),' ','');

  if length(p_name) not between 2 and 80

    or p_phone !~
      '^(0|[+]233)[1-9][0-9]{8}$'

  then

    return null;

  end if;

  -- VERIFY AND LOCK THE BRANCH

  select br.id into branch

  from public.branches br

  join public.services s
    on s.branch_id = br.id

  where br.business_id = p_shop

    and s.id = p_service

    and br.queue_open_date = d

  for update of br;

  if not found then
    return null;
  end if;

  -- PREVENT DUPLICATE SUBMISSIONS

  select ticket_no into num

  from public.queue_tickets

  where desk_request = p_request

    and branch_id = branch

    and ticket_day = d;

  if found then
    return num;
  end if;

  -- VERIFY SERVICE AND WORKER AVAILABILITY

  select * into offer

  from public.queue_options

  where branch_id = branch

    and service_id = p_service

    and worker_id = p_worker

    and price_pesewas = p_price;

  if not found then
    return null;
  end if;

  -- GENERATE NEXT TICKET NUMBER

  select coalesce(max(ticket_no),0) + 1

  into num

  from public.queue_tickets

  where branch_id = branch

    and ticket_day = d;

  -- CREATE THE TICKET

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
    minutes,
    desk_request,
    replaces

  )

  values (

    old_ticket.customer_id,
    branch,
    p_service,
    p_worker,
    d,
    num,
    p_name,
    '+233' || right(p_phone,9),
    offer.summary,
    p_price,
    offer.minutes,
    p_request,
    p_old

  );

  return num;

exception

  when unique_violation then
    return null;

end;

$$;

-- FUNCTION PERMISSIONS

revoke all on function

  public.desk_ticket(
    uuid,uuid,uuid,uuid,
    integer,text,text,uuid
  )

from public, anon, authenticated;

grant execute on function

  public.desk_ticket(
    uuid,uuid,uuid,uuid,
    integer,text,text,uuid
  )

to authenticated;

commit;