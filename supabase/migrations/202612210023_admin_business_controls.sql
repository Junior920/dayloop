begin;

-- BUSINESS ADMINISTRATION

create function public.admin_business_control(
  p_business uuid,
  p_action text default 'view',
  p_days integer default null,
  p_reason text default null,
  p_version text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$

declare

  actor uuid := auth.uid();

  stamp timestamptz;

  active_id uuid;

  revision text;

  history jsonb;

  why text := regexp_replace(
    p_reason,
    '^\s+|\s+$',
    '',
    'g'
  );

begin

  -- VERIFY PLATFORM ADMINISTRATOR

  perform 1
  from dayloop_internal.platform_admins a

  join auth.users u
    on u.id = a.user_id

  where a.user_id = actor
    and u.deleted_at is null
    and (
      u.banned_until is null
      or u.banned_until <= clock_timestamp()
    )

  for share of a;

  if not found
    or public.my_account_suspended() is not false
  then

    raise exception 'Admin access required'
      using errcode = '42501';

  end if;

  -- VALIDATE ACTION

  if p_action is null
    or p_action not in ('view', 'suspend', 'lift')
  then

    raise exception 'Invalid action'
      using errcode = '22023';

  end if;

  -- LOCK BUSINESS DURING CHANGES

  if p_action = 'view' then

    perform 1
    from public.businesses
    where id = p_business
    for share;

  else

    perform 1
    from public.businesses
    where id = p_business
    for update;

  end if;

  if not found then

    raise exception 'Business unavailable'
      using errcode = 'DL004';

  end if;

  stamp := clock_timestamp();

  -- FIND CURRENT SUSPENSION

  select s.id
  into active_id

  from dayloop_internal.business_suspensions s

  where s.business_id = p_business
    and s.lifted_at is null
    and s.started_at <= stamp
    and (
      s.ends_at is null
      or s.ends_at > stamp
    )

  order by s.started_at desc, s.id desc

  limit 1;

  -- PREVENT OUTDATED ADMIN ACTIONS

  select concat(
    p_business,
    '/',
    count(*),
    '/',
    count(lifted_at),
    '/',
    coalesce(active_id::text, '-')
  )

  into revision

  from dayloop_internal.business_suspensions

  where business_id = p_business;

  -- RETURN BUSINESS CONTROLS AND HISTORY

  if p_action = 'view' then

    select jsonb_agg(
      h order by h.started_at desc, h.id desc
    )

    into history

    from (

      select
        id,
        started_at,
        ends_at,
        reason,
        lifted_at,
        lift_reason,

        case
          when lifted_at is not null
            then 'Reactivated'

          when ends_at <= stamp
            then 'Expired'

          else 'Suspended'

        end as status

      from dayloop_internal.business_suspensions

      where business_id = p_business

      order by started_at desc, id desc

      limit 10

    ) h;

    return jsonb_build_object(
      'active', active_id is not null,
      'version', revision,
      'history', coalesce(history, '[]'::jsonb)
    );

  end if;

  -- VALIDATE CURRENT STATE

  if p_version is distinct from revision

    or (
      p_action = 'suspend'
      and active_id is not null
    )

    or (
      p_action = 'lift'
      and active_id is null
    )

  then

    raise exception 'Refresh controls'
      using errcode = 'DL004';

  end if;

  -- VALIDATE REASON

  if why is null
    or length(why) not between 5 and 500
  then

    raise exception 'Invalid reason'
      using errcode = '22023';

  end if;

  -- SUSPEND BUSINESS

  if p_action = 'suspend' then

    if p_days is null
      or p_days not in (0, 1, 3, 7, 30, 90)
    then

      raise exception 'Invalid duration'
        using errcode = '22023';

    end if;

    insert into dayloop_internal.business_suspensions (
      business_id,
      suspended_by,
      started_at,
      ends_at,
      reason
    )

    values (
      p_business,
      actor,
      stamp,

      case
        when p_days > 0 then
          stamp + make_interval(
            hours => p_days * 24
          )
      end,

      why
    );

  -- REACTIVATE BUSINESS

  else

    update dayloop_internal.business_suspensions

    set
      lifted_at = stamp,
      lifted_by = actor,
      lift_reason = why

    where id = active_id
      and lifted_at is null;

    if not found then

      raise exception 'Refresh controls'
        using errcode = 'DL004';

    end if;

  end if;

  return public.admin_business_control(p_business);

end;

$$;

-- RESTRICT FUNCTION ACCESS

revoke all on function public.admin_business_control(
  uuid, text, integer, text, text
)
from public, anon, authenticated;

grant execute on function public.admin_business_control(
  uuid, text, integer, text, text
)
to authenticated;

commit;