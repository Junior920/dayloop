begin;

-- ADMINISTRATIVE ACCOUNT CONTROLS

create function public.admin_account_control(
  p_account uuid,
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

  protected boolean;

  active_id uuid;

  revision text;

  history jsonb;

begin

  -- VALIDATE REQUEST

  if p_action is null

    or p_action not in (
      'view',
      'suspend',
      'lift'
    )

    or p_account is null

  then

    raise exception 'Invalid request';

  end if;

  -- VERIFY ADMINISTRATOR

  if not exists (

    select 1

    from dayloop_internal.platform_admins a

    join auth.users u
      on u.id = a.user_id

    where a.user_id = actor

      and u.deleted_at is null

      and (
        u.banned_until is null
        or u.banned_until <= clock_timestamp()
      )

  ) or public.my_account_suspended()

  then

    raise exception 'Access denied'
      using errcode = '42501';

  end if;

  -- SERIALIZE ADMINISTRATIVE CHANGES

  if p_action <> 'view' then

    perform pg_advisory_xact_lock(
      hashtextextended(p_account::text, 0)
    );

    lock table dayloop_internal.platform_admins
      in share mode;

    if not exists (
      select 1
      from dayloop_internal.platform_admins
      where user_id = actor
    ) then

      raise exception 'Access denied'
        using errcode = '42501';

    end if;

  end if;

  -- VERIFY TARGET ACCOUNT

  if not exists (

    select 1
    from auth.users

    where id = p_account
      and deleted_at is null

  ) then

    raise exception 'Account unavailable';

  end if;

  -- PROTECT ADMINISTRATORS

  protected := p_account = actor or exists (

    select 1
    from dayloop_internal.platform_admins
    where user_id = p_account

  );

  stamp := clock_timestamp();

  -- CHECK ACTIVE SUSPENSION

  select s.id

  into active_id

  from dayloop_internal.account_suspensions s

  where s.account_id = p_account

    and s.lifted_at is null

    and s.started_at <= stamp

    and (
      s.ends_at is null
      or s.ends_at > stamp
    )

  order by s.started_at desc, s.id desc

  limit 1;

  -- GENERATE CURRENT ACCOUNT REVISION

  select

    count(*)::text || '/' ||

    count(s.lifted_at)::text || '/' ||

    coalesce(active_id::text, '-')

  into revision

  from dayloop_internal.account_suspensions s

  where s.account_id = p_account;

  -- LOAD SUSPENSION HISTORY

  if p_action = 'view' then

    select coalesce(

      jsonb_agg(
        h order by h.started_at desc, h.id desc
      ),

      '[]'::jsonb

    )

    into history

    from (

      select

        id,
        started_at,
        ends_at,
        suspended_by,
        reason,
        lifted_at,
        lifted_by,
        lift_reason

      from dayloop_internal.account_suspensions

      where account_id = p_account

      order by started_at desc, id desc

      limit 10

    ) h;

    return jsonb_build_object(

      'protected', protected,

      'active', active_id is not null,

      'version', revision,

      'history', history

    );

  end if;

  -- BLOCK ADMINISTRATOR MODIFICATIONS

  if protected then

    raise exception 'Protected account'
      using errcode = '42501';

  end if;

  -- REJECT OUTDATED REQUESTS

  if p_version is distinct from revision then

    raise exception 'Refresh required'
      using errcode = 'DL004';

  end if;

  -- VALIDATE REASON

  p_reason := regexp_replace(
    p_reason,
    '^\s+|\s+$',
    '',
    'g'
  );

  if p_reason is null

    or length(p_reason) not between 5 and 500

  then

    raise exception 'Invalid reason';

  end if;

  -- SUSPEND ACCOUNT

  if p_action = 'suspend' then

    if active_id is not null

      or p_days is null

      or p_days not in (
        0, 1, 3, 7, 30, 90
      )

    then

      raise exception 'Invalid suspension';

    end if;

    insert into dayloop_internal.account_suspensions (

      account_id,
      suspended_by,
      started_at,
      ends_at,
      reason

    )

    values (

      p_account,

      actor,

      stamp,

      case
        when p_days > 0
        then stamp + make_interval(
          hours => 24 * p_days
        )
      end,

      p_reason

    );

  -- REACTIVATE ACCOUNT

  else

    if active_id is null then

      raise exception 'No active suspension';

    end if;

    update dayloop_internal.account_suspensions

    set

      lifted_at = stamp,

      lifted_by = actor,

      lift_reason = p_reason

    where id = active_id
      and lifted_at is null;

    if not found then

      raise exception 'Refresh required'
        using errcode = 'DL004';

    end if;

  end if;

  return jsonb_build_object(
    'saved', true
  );

end;
$$;

-- RESTRICT ACCESS

revoke all on function
  public.admin_account_control(
    uuid, text, integer, text, text
  )
from public, anon, authenticated;

grant execute on function
  public.admin_account_control(
    uuid, text, integer, text, text
  )
to authenticated;

commit;