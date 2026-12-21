begin;

set local lock_timeout = '5s';

-- VERIFY EXISTING CONFIGURATION

do $$
begin

  -- CHECK PREVIOUS MIGRATION

  if to_regprocedure(
    'public.my_account_suspended()'
  ) is null

  or to_regclass(
    'dayloop_internal.account_suspensions'
  ) is null

  then

    raise exception
      'Check migration 018 first';

  end if;

  -- PREVENT OVERWRITING EXISTING REQUEST CHECKS

  if exists (

    select 1

    from pg_db_role_setting s

    cross join lateral unnest(
      s.setconfig
    ) as c(setting)

    where s.setrole in (
      0,
      'authenticator'::regrole::oid
    )

    and s.setdatabase in (
      0,
      (
        select oid
        from pg_database
        where datname = current_database()
      )
    )

    and split_part(
      c.setting,
      '=',
      1
    ) = 'pgrst.db_pre_request'

  ) then

    raise exception
      'Existing pre-request setting found';

  end if;

end;
$$;

-- CHECK AUTHENTICATED DATABASE REQUESTS

create function public.dayloop_check_request()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin

  if current_user = 'authenticated' then

    if public.my_account_suspended() then

      raise sqlstate 'PT403'
        using message = 'DAYLOOP_ACCOUNT_SUSPENDED';

    end if;

  end if;

end;
$$;

-- FUNCTION PERMISSIONS

revoke all on function
  public.dayloop_check_request()
from public;

grant execute on function
  public.dayloop_check_request()
to anon, authenticated, service_role;

-- PROTECT STORAGE ACCESS

create policy dayloop_suspension_guard

on storage.objects

as restrictive

for all

to authenticated

using (
  not (select public.my_account_suspended())
)

with check (
  not (select public.my_account_suspended())
);

-- ENABLE DATABASE REQUEST ENFORCEMENT

alter role authenticator

set pgrst.db_pre_request =
  'public.dayloop_check_request';

-- RELOAD API CONFIGURATION

notify pgrst, 'reload config';

commit;