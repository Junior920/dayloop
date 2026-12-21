begin;

-- PLATFORM ACCOUNT ACTIVITY

create function public.admin_account_activity()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare

  stamp timestamptz := now();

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
        or u.banned_until <= stamp
      )

  ) then

    raise exception 'Access denied'
      using errcode = '42501';

  end if;

  -- ACCOUNT STATISTICS

  return (

    select jsonb_build_object(

      'total',
      count(*),

      'verified',
      count(email_confirmed_at),

      'unverified',
      count(*) - count(email_confirmed_at),

      'new30',
      count(*) filter (
        where created_at between
          stamp - interval '720 hours'
          and stamp
      ),

      'recent7',
      count(*) filter (
        where last_sign_in_at between
          stamp - interval '168 hours'
          and stamp
      ),

      'recent30',
      count(*) filter (
        where last_sign_in_at between
          stamp - interval '720 hours'
          and stamp
      ),

      'older',
      count(*) filter (
        where last_sign_in_at <
          stamp - interval '720 hours'
      ),

      'never',
      count(*) filter (
        where last_sign_in_at is null
      )

    )

    from auth.users

    where deleted_at is null

  );

end;
$$;

-- RESTRICT ACCESS

revoke all on function
  public.admin_account_activity()
from public, anon, authenticated;

grant execute on function
  public.admin_account_activity()
to authenticated;

commit;