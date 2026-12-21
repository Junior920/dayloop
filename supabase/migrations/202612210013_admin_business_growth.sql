begin;

-- PLATFORM BUSINESS GROWTH ANALYTICS

create function public.admin_business_growth()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare

  stamp timestamptz := statement_timestamp();

  current_month timestamp := date_trunc(
    'month',
    stamp at time zone 'Africa/Accra'
  );

begin

  -- VERIFY PLATFORM ADMINISTRATOR

  if not exists (

    select 1
    from dayloop_internal.platform_admins
    where user_id = auth.uid()

  ) then

    raise exception 'Access denied'
      using errcode = '42501';

  end if;

  return (

    -- LOAD BUSINESS AND SUBSCRIPTION DATA

    with base as (

      select

        date_trunc(
          'month',
          b.created_at at time zone 'Africa/Accra'
        ) as joined,

        date_trunc(
          'month',
          s.trial_started_at at time zone 'Africa/Accra'
        ) as trial,

        s.current_status as state,

        s.plan_code as plan

      from public.businesses b

      left join public.subscription_overview s
        on s.business_id = b.id

      where b.created_at <= stamp

    ),

    -- LAST SIX CALENDAR MONTHS

    months as (

      select
        current_month - i * interval '1 month' as m

      from generate_series(0, 5) as g(i)

    ),

    -- MONTHLY REGISTRATIONS AND TRIALS

    trend as (

      select

        to_char(m, 'Mon YYYY') as label,

        m,

        (
          select count(*)
          from base
          where joined = m
        ) as registrations,

        (
          select count(*)
          from base
          where trial = m
        ) as trials

      from months

    ),

    -- CURRENT PLAN DISTRIBUTION

    plans as (

      select

        plan,

        count(*) as businesses

      from base

      where state in (
        'trialing',
        'active',
        'grace',
        'complimentary'
      )

      group by plan

    )

    -- RETURN STATISTICS

    select jsonb_build_object(

      'total',
      count(*),

      'started',
      count(trial),

      'trialing',
      count(*) filter (
        where state = 'trialing'
      ),

      'trend',
      (
        select jsonb_agg(
          to_jsonb(t) - 'm'
          order by m
        )
        from trend t
      ),

      'plans',
      coalesce(
        (
          select jsonb_agg(
            p order by businesses desc, plan
          )
          from plans p
        ),
        '[]'::jsonb
      )

    )

    from base

  );

end;
$$;

-- RESTRICT ACCESS

revoke all on function
  public.admin_business_growth()
from public, anon, authenticated;

grant execute on function
  public.admin_business_growth()
to authenticated;

commit;