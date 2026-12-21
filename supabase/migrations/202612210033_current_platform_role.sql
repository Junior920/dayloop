begin;

-- IDENTIFY SIGNED-IN ADMINISTRATOR ROLE

create function public.my_platform_role()

returns text

language sql
stable
security definer
set search_path = ''

as $$

  select dayloop_internal.current_admin_role();

$$;

-- RESTRICT FUNCTION ACCESS

revoke all
on function public.my_platform_role()
from public, anon, authenticated;

grant execute
on function public.my_platform_role()
to authenticated;

commit;