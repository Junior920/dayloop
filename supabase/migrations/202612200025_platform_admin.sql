begin;

-- DAYLOOP PLATFORM ADMINISTRATORS

create table dayloop_internal.platform_admins (

  user_id uuid primary key
    references auth.users(id)
    on delete cascade,

  granted_at timestamptz
    not null default now()

);

alter table dayloop_internal.platform_admins
enable row level security;

revoke all
on dayloop_internal.platform_admins
from public, anon, authenticated;

-- PRIVATE PLATFORM STATISTICS

create function public.platform_overview()

returns jsonb

language plpgsql
stable
security definer
set search_path = ''

as $$
begin

  -- VERIFY PLATFORM ADMINISTRATOR

  if not exists (

    select 1
    from dayloop_internal.platform_admins
    where user_id = auth.uid()

  ) then

    return null;

  end if;

  -- PLATFORM OVERVIEW

  return jsonb_build_object(

    'Registered accounts',
    (
      select count(*)
      from auth.users
    ),

    'Businesses',
    (
      select count(*)
      from public.businesses
    ),

    'Branches',
    (
      select count(*)
      from public.branches
    ),

    'Active workers',
    (
      select count(*)
      from public.workers
      where active
    ),

    'Free trials',
    count(*) filter (
      where current_status = 'trialing'
    ),

    'Active subscriptions',
    count(*) filter (
      where current_status = 'active'
    ),

    'In grace period',
    count(*) filter (
      where current_status = 'grace'
    ),

    'Expired',
    count(*) filter (
      where current_status = 'expired'
    ),

    'Cancelled',
    count(*) filter (
      where current_status = 'cancelled'
    ),

    'No plan',
    count(*) filter (
      where current_status = 'unassigned'
    )

  )

  from public.subscription_overview;

end;
$$;

-- FUNCTION PERMISSIONS

revoke all
on function public.platform_overview()
from public, anon, authenticated;

grant execute
on function public.platform_overview()
to authenticated;

notify pgrst, 'reload schema';

commit;