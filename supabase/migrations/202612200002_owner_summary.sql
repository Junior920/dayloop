begin;

create function public.owner_summary(
  p_shop uuid,
  p_branch uuid,
  p_days integer
)

returns jsonb
language plpgsql
stable
security definer
set search_path = ''

as $$
declare

  today date :=
    (now() at time zone 'Africa/Accra')::date;

  first_day date;

begin

  -- VALIDATE REPORTING PERIOD

  if p_days is null
    or p_days not in (1,7,30)
  then
    return null;
  end if;

  first_day := today - (p_days - 1);

  -- VERIFY BUSINESS OWNERSHIP

  if not exists (
    select 1

    from public.businesses

    where id = p_shop
      and owner_id = auth.uid()
  ) then

    return null;

  end if;

  -- VERIFY SELECTED BRANCH

  if p_branch is not null
    and not exists (

      select 1

      from public.branches

      where id = p_branch
        and business_id = p_shop

    )
  then

    return null;

  end if;

  -- GENERATE BUSINESS REPORT

  return (

    with locations as (

      select id

      from public.branches

      where business_id = p_shop

        and (
          p_branch is null
          or id = p_branch
        )
    ),

    visits as (

      -- LIVE QUEUE VISITS

      select
        true as queued,
        q.status::text as state,
        q.price_pesewas as price

      from public.queue_tickets q

      join locations b
        on b.id = q.branch_id

      where q.ticket_day
        between first_day and today

      union all

      -- APPOINTMENTS

      select
        false,
        a.status::text,
        a.price_pesewas

      from public.appointments a

      join locations b
        on b.id = a.branch_id

      where a.starts_at >= (
        first_day::timestamp
        at time zone 'Africa/Accra'
      )

      and a.starts_at < (
        (today + 1)::timestamp
        at time zone 'Africa/Accra'
      )

    )

    select jsonb_build_object(

      'period',

      to_char(first_day,'DD Mon YYYY') ||

      case
        when p_days = 1 then ''
        else ' – ' ||
          to_char(today,'DD Mon YYYY')
      end,

      'queue',

      count(*) filter (
        where queued
          and state = 'completed'
      ),

      'bookings',

      count(*) filter (
        where not queued
          and state = 'completed'
      ),

      'cancelled',

      count(*) filter (
        where state = 'cancelled'
      ),

      'missed',

      count(*) filter (
        where state in ('missed','no_show')
      ),

      'value',

      coalesce(
        sum(price) filter (
          where state = 'completed'
        ),
        0
      )

    )

    from visits

  );

end;
$$;

-- OWNER REPORT PERMISSIONS

revoke all on function
public.owner_summary(uuid,uuid,integer)
from public, anon;

grant execute on function
public.owner_summary(uuid,uuid,integer)
to authenticated;

notify pgrst, 'reload schema';

commit;