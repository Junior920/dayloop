begin;

-- VALIDATE SUBSCRIPTION BEFORE NEW VISITS

create function dayloop_internal.check_new_visit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin

  if not exists (

    select 1

    from public.branches b

    join public.subscription_overview s
      on s.business_id = b.business_id

    where b.id = new.branch_id

      and s.current_status in (
        'trialing',
        'active',
        'grace'
      )

      and s.period_start <= statement_timestamp()

  ) then

    raise exception 'New visits unavailable'
      using errcode = 'DL003';

  end if;

  return new;

end;
$$;

revoke all on function
dayloop_internal.check_new_visit()
from public, anon, authenticated;

-- PROTECT NEW QUEUE TICKETS

create trigger "00_check_new_queue_access"

before insert on public.queue_tickets

for each row

execute function dayloop_internal.check_new_visit();

-- PROTECT NEW APPOINTMENTS

create trigger "00_check_new_booking_access"

before insert on public.appointments

for each row

execute function dayloop_internal.check_new_visit();

commit;