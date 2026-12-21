begin;

-- CUSTOMER ACTIVITY SUMMARY

create function public.admin_customer_activity(
  p_customer uuid
)
returns table (
  channel text,
  records bigint,
  completed bigint,
  cancelled bigint,
  missed bigint,
  other bigint,
  replacements bigint,
  latest timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin

  -- VERIFY PLATFORM ADMINISTRATOR

  if not exists (

    select 1

    from dayloop_internal.platform_admins a

    join auth.users u
      on u.id = a.user_id

    where a.user_id = auth.uid()

      and u.deleted_at is null

      and (
        u.banned_until is null
        or u.banned_until <= statement_timestamp()
      )

  ) then

    raise exception 'Access denied'
      using errcode = '42501';

  end if;

  -- VERIFY CUSTOMER ACCOUNT

  if not exists (

    select 1
    from auth.users u

    where u.id = p_customer
      and u.deleted_at is null

  ) then

    return;

  end if;

  return query

  -- COLLECT CUSTOMER ACTIVITY

  with activity as (

    select

      'Appointments'::text as source,

      a.status as state,

      a.created_at as logged,

      false as replacement

    from public.appointments a

    where a.customer_id = p_customer

    union all

    select

      'Queue tickets',

      q.status,

      q.created_at,

      q.replaces is not null

    from public.queue_tickets q

    where q.customer_id = p_customer

  )

  -- CALCULATE STATISTICS

  select

    c.label,

    count(v.source),

    count(*) filter (
      where v.state = 'completed'
    ),

    count(*) filter (
      where v.state = 'cancelled'
    ),

    count(*) filter (
      where v.state in ('missed', 'no_show')
    ),

    count(v.source) filter (
      where v.state is null
        or v.state not in (
          'completed',
          'cancelled',
          'missed',
          'no_show'
        )
    ),

    count(*) filter (
      where v.replacement
    ),

    max(v.logged)

  from (
    values
      ('Appointments'),
      ('Queue tickets')
  ) as c(label)

  left join activity v
    on v.source = c.label

  group by c.label

  order by c.label;

end;
$$;

-- RESTRICT ACCESS

revoke all on function
  public.admin_customer_activity(uuid)
from public, anon, authenticated;

grant execute on function
  public.admin_customer_activity(uuid)
to authenticated;

commit;