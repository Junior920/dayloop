begin;

-- RECORD WHO CANCELLED THE TICKET

alter table public.queue_tickets

  add column cancelled_by_owner uuid;

-- INDEPENDENT OWNER CANCELLATION

create function public.owner_cancel_ticket(

  p_id uuid,

  p_expected text

)

returns text

language plpgsql
security definer
set search_path = ''

as $$

begin

  update public.queue_tickets q

  set

    status = 'cancelled',

    closed_at = clock_timestamp(),

    cancelled_by_owner = auth.uid()

  from public.branches br

  join public.businesses b

    on b.id = br.business_id

  where q.id = p_id

    and q.branch_id = br.id

    and b.owner_id = auth.uid()

    and q.ticket_day =

      (now() at time zone 'Africa/Accra')::date

    and q.status = p_expected

    and q.status in (

      'waiting',

      'called',

      'serving'

    );

  if found then

    return 'ok';

  end if;

  return 'changed';

end;

$$;

-- FUNCTION PERMISSIONS

revoke all on function

  public.owner_cancel_ticket(uuid,text)

from public, anon, authenticated;

grant execute on function

  public.owner_cancel_ticket(uuid,text)

to authenticated;

commit;