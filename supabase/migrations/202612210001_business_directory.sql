begin;

-- SUPER ADMIN BUSINESS DIRECTORY

create function public.admin_business_directory(
  p_search text default '',
  p_page integer default 1
)

returns table (
  business_id uuid,
  business_name text,
  registered_at timestamptz,
  plan_code text,
  subscription_status text,
  period_end timestamptz,
  branch_count bigint,
  worker_count bigint,
  total_count bigint
)

language plpgsql
stable
security definer
set search_path = ''

as $$
begin

  -- VERIFY ADMINISTRATOR

  if not exists (
    select 1
    from dayloop_internal.platform_admins
    where user_id = auth.uid()
  ) then
    return;
  end if;

  -- VALIDATE INPUT

  if p_page is null
    or p_page < 1
    or p_page > 1000000
    or length(coalesce(p_search, '')) > 100
  then
    return;
  end if;

  -- LOAD BUSINESSES

  return query

  select
    b.id,

    b.name::text,

    b.created_at,

    s.plan_code::text,

    coalesce(
      s.current_status::text,
      'unassigned'
    ),

    s.period_end,

    (
      select count(*)
      from public.branches br
      where br.business_id = b.id
    ),

    (
      select count(*)
      from public.workers w

      join public.branches br
        on br.id = w.branch_id

      where br.business_id = b.id
        and w.active
    ),

    count(*) over ()

  from public.businesses b

  left join public.subscription_overview s
    on s.business_id = b.id

  where strpos(
    lower(b.name),
    lower(trim(coalesce(p_search, '')))
  ) > 0

  order by b.created_at desc, b.id

  limit 20

  offset ((p_page - 1) * 20);

end;
$$;

revoke all on function
public.admin_business_directory(text, integer)
from public, anon, authenticated;

grant execute on function
public.admin_business_directory(text, integer)
to authenticated;

notify pgrst, 'reload schema';

commit;