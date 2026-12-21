begin;

-- ADMINISTRATOR ROLE CHANGE HISTORY

create table dayloop_internal.admin_role_events (

  id uuid primary key default gen_random_uuid(),

  account_id uuid not null,

  actor_id uuid not null,

  old_role text,

  new_role text,

  reason text not null
    check (length(reason) between 5 and 500),

  created_at timestamptz not null
    default clock_timestamp(),

  check (
    account_id <> actor_id
    and old_role is distinct from new_role
  )

);

create index admin_role_events_account
on dayloop_internal.admin_role_events(account_id);

-- PROTECT ROLE HISTORY

alter table dayloop_internal.admin_role_events
enable row level security;

revoke all
on dayloop_internal.admin_role_events
from public, anon, authenticated;

-- ADMINISTRATOR ROLE MANAGEMENT

create function public.admin_role_control(

  p_account uuid,

  p_action text default 'view',

  p_role text default null,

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

  previous text;

  eligible boolean;

  protected boolean;

  revision text;

  why text := regexp_replace(
    p_reason,
    '^\s+|\s+$',
    '',
    'g'
  );

begin

  -- REQUIRE SUPER ADMIN ACCESS

  if dayloop_internal.current_admin_role()
    is distinct from 'super_admin'

  then

    raise exception 'Access denied'
      using errcode = '42501';

  end if;

  -- VALIDATE REQUEST

  if p_account is null

    or p_action is null

    or p_action not in (
      'view',
      'grant',
      'change',
      'revoke'
    )

  then

    raise exception 'Invalid request'
      using errcode = '22023';

  end if;

  -- SERIALIZE ADMINISTRATIVE CHANGES

  if p_action <> 'view' then

    perform pg_advisory_xact_lock(
      hashtextextended(p_account::text, 0)
    );

    lock table dayloop_internal.platform_admins
      in share mode;

    lock table dayloop_internal.delegated_admins
      in row exclusive mode;

    -- RECHECK SUPER ADMIN PERMISSION

    if dayloop_internal.current_admin_role()
      is distinct from 'super_admin'

    then

      raise exception 'Access denied'
        using errcode = '42501';

    end if;

    perform 1
    from auth.users
    where id = p_account
    for share;

  end if;

  -- PROTECT SUPER ADMIN AND CURRENT ACCOUNT

  protected := p_account = actor

    or exists (

      select 1

      from dayloop_internal.platform_admins

      where user_id = p_account

    );

  -- VERIFY ACCOUNT ELIGIBILITY

  select

    u.deleted_at is null

    and u.email_confirmed_at is not null

    and (
      u.banned_until is null
      or u.banned_until <= clock_timestamp()
    )

    and not exists (

      select 1

      from dayloop_internal.account_suspensions s

      where s.account_id = u.id

        and s.lifted_at is null

        and s.started_at <= clock_timestamp()

        and (
          s.ends_at is null
          or s.ends_at > clock_timestamp()
        )

    )

  into eligible

  from auth.users u

  where u.id = p_account;

  if not found then

    raise exception 'Account unavailable'
      using errcode = 'DL004';

  end if;

  -- LOAD EXISTING ADMINISTRATOR ROLE

  select role_code

  into previous

  from dayloop_internal.delegated_admins

  where user_id = p_account;

  -- GENERATE CURRENT REVISION

  select concat(

    p_account,

    '/',

    coalesce(previous, '-'),

    '/',

    count(*)

  )

  into revision

  from dayloop_internal.admin_role_events

  where account_id = p_account;

  -- RETURN CURRENT ROLE CONTROLS

  if p_action = 'view' then

    return jsonb_build_object(

      'protected', protected,

      'eligible', eligible and not protected,

      'role',

      case

        when protected then 'super_admin'

        else previous

      end,

      'version', revision

    );

  end if;

  -- BLOCK PROTECTED AND INELIGIBLE ACCOUNTS

  if protected

    or (
      p_action <> 'revoke'
      and eligible is not true
    )

  then

    raise exception 'Account protected or ineligible'
      using errcode = '42501';

  end if;

  -- REJECT OUTDATED REQUESTS

  if p_version is distinct from revision

    or (
      p_action = 'grant'
      and previous is not null
    )

    or (
      p_action <> 'grant'
      and previous is null
    )

  then

    raise exception 'Refresh role controls'
      using errcode = 'DL004';

  end if;

  -- VALIDATE ROLE AND REASON

  if why is null

    or length(why) not between 5 and 500

    or (
      p_action = 'revoke'
      and p_role is not null
    )

    or (

      p_action <> 'revoke'

      and (

        p_role is null

        or p_role not in (
          'operations',
          'support',
          'finance'
        )

        or p_role is not distinct from previous

      )

    )

  then

    raise exception 'Invalid role or reason'
      using errcode = '22023';

  end if;

  -- REVOKE ADMINISTRATOR ACCESS

  if p_action = 'revoke' then

    delete from dayloop_internal.delegated_admins

    where user_id = p_account;

  -- APPOINT ADMINISTRATOR

  elsif p_action = 'grant' then

    insert into dayloop_internal.delegated_admins (

      user_id,
      role_code,
      granted_by

    )

    values (

      p_account,
      p_role,
      actor

    );

  -- CHANGE ADMINISTRATOR ROLE

  else

    update dayloop_internal.delegated_admins

    set

      role_code = p_role,

      granted_by = actor,

      granted_at = clock_timestamp()

    where user_id = p_account;

  end if;

  -- RECORD ADMINISTRATIVE ACTION

  insert into dayloop_internal.admin_role_events (

    account_id,
    actor_id,
    old_role,
    new_role,
    reason

  )

  values (

    p_account,
    actor,
    previous,
    p_role,
    why

  );

  -- RETURN UPDATED CONTROLS

  return public.admin_role_control(p_account);

end;

$$;

-- RESTRICT FUNCTION ACCESS

revoke all on function public.admin_role_control(
  uuid, text, text, text, text
)
from public, anon, authenticated;

grant execute on function public.admin_role_control(
  uuid, text, text, text, text
)
to authenticated;

-- INTEGRATE WITH EXISTING AUDIT LOG

do $migration$

declare

  ddl text := pg_get_functiondef(

    'public.admin_audit_log(text,text,integer)'::regprocedure

  );

  marker constant text :=
    'from dayloop_internal.subscription_adjustments';

begin

  -- VERIFY EXISTING AUDIT FUNCTION

  if array_length(
    string_to_array(ddl, marker),
    1
  ) is distinct from 2

    or strpos(
      ddl,
      'dayloop_internal.current_admin_role()'
    ) = 0

    or strpos(
      ddl,
      'dayloop_internal.admin_role_events'
    ) > 0

  then

    raise exception 'Unexpected audit definition';

  end if;

  -- ADD ADMINISTRATOR ROLE EVENTS

  execute replace(

    ddl,

    marker,

    marker || $events$

      union all

      select

        'account',

        id,

        account_id,

        case

          when old_role is null
            then 'granted_' || new_role

          when new_role is null
            then 'revoked_' || old_role

          else
            'changed_' || old_role || '_to_' || new_role

        end,

        created_at,

        actor_id,

        reason,

        null::timestamptz,

        null::jsonb

      from dayloop_internal.admin_role_events

    $events$

  );

end;

$migration$;

commit;