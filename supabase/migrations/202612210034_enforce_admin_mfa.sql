begin;

-- CHECK ADMINISTRATIVE FUNCTION COVERAGE

do $$
declare
  missing text;
begin

  select string_agg(
    p.oid::regprocedure::text,
    ', '
  )

  into missing

  from pg_proc p

  where p.pronamespace = 'public'::regnamespace

    and p.prokind = 'f'

    and (
      left(p.proname, 6) = 'admin_'
      or p.proname = 'platform_overview'
    )

    and p.prosrc !~*
      'dayloop_internal[.]current_admin_role[[:space:]]*[(]';

  if missing is not null then

    raise exception
      'Review admin functions before enabling MFA: %',
      missing;

  end if;

end;
$$;


-- IDENTIFY ADMINISTRATORS FOR MFA SETUP

create or replace function public.my_platform_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$

  select

    case

      when a.user_id is not null
        then 'super_admin'

      when d.granted_at is not null
        and u.email_confirmed_at is not null
        then d.role_code

    end

  from auth.users u

  left join dayloop_internal.platform_admins a
    on a.user_id = u.id

  left join dayloop_internal.delegated_admins d
    on d.user_id = u.id

  where u.id = auth.uid()

    and u.deleted_at is null

    and (
      u.banned_until is null
      or u.banned_until <= statement_timestamp()
    )

    and public.my_account_suspended() is false;

$$;


-- RESTRICT ROLE LOOKUP

revoke all
on function public.my_platform_role()
from public, anon;

grant execute
on function public.my_platform_role()
to authenticated;


-- REQUIRE MFA FOR ADMINISTRATIVE OPERATIONS

create or replace function
dayloop_internal.current_admin_role()

returns text
language plpgsql
stable
security definer
set search_path = ''
as $$

declare

  r text := public.my_platform_role();

begin

  if r is null

    or r not in (
      'super_admin',
      'operations',
      'support',
      'finance'
    )

    or (
      auth.jwt() ->> 'aal'
    ) is distinct from 'aal2'

  then

    raise exception 'Administrator access denied'
      using errcode = '42501';

  end if;

  return r;

end;

$$;


-- KEEP ADMINISTRATIVE AUTHORISATION INTERNAL

revoke all
on function dayloop_internal.current_admin_role()
from public, anon, authenticated;

commit;