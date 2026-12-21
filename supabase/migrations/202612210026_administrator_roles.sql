begin;

-- DELEGATED PLATFORM ADMINISTRATORS

create table dayloop_internal.delegated_admins (

  user_id uuid primary key
    references auth.users(id)
    on delete cascade,

  role_code text not null
    check (
      role_code in (
        'operations',
        'support',
        'finance'
      )
    ),

  granted_by uuid not null,

  granted_at timestamptz not null
    default clock_timestamp(),

  check (user_id <> granted_by)

);

-- PROTECT ADMINISTRATOR RECORDS

alter table dayloop_internal.delegated_admins
enable row level security;

revoke all
on dayloop_internal.delegated_admins
from public, anon, authenticated;

-- IDENTIFY CURRENT ADMINISTRATOR ROLE

create function dayloop_internal.current_admin_role()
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

-- KEEP ROLE RESOLUTION INTERNAL

revoke all
on function dayloop_internal.current_admin_role()
from public, anon, authenticated;

commit;