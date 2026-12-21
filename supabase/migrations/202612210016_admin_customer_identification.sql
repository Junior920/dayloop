begin;

-- INCLUDE CUSTOMERS IN USER DIRECTORY

create or replace function public.admin_user_directory(
  p_search text default '',
  p_role text default 'all',
  p_page integer default 1
)
returns table (
  account_id uuid,
  email text,
  verified boolean,
  registered_at timestamptz,
  last_sign_in timestamptz,
  roles text[],
  assignments text[],
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare

  q text := lower(btrim(coalesce(p_search, '')));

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
        or u.banned_until <= statement_timestamp()
      )

  ) then

    raise exception 'Access denied'
      using errcode = '42501';

  end if;

  -- VALIDATE FILTERS

  if length(q) > 100

    or p_page is null

    or p_page not between 1 and 1000000

    or p_role is null

    or p_role not in (
      'all',
      'admin',
      'owner',
      'staff',
      'manager',
      'receptionist',
      'worker',
      'none',
      'customer',
      'customer_only'
    )

  then

    raise exception 'Invalid filters';

  end if;

  return query

  with memberships as (

    -- PLATFORM ADMINISTRATORS

    select

      a.user_id,

      'admin' as kind,

      'Platform administrator' as detail

    from dayloop_internal.platform_admins a

    union all

    -- BUSINESS OWNERS

    select

      b.owner_id,

      'owner',

      'Owner · ' || b.name

    from public.businesses b

    union all

    -- BRANCH STAFF

    select

      r.user_id,

      r.role,

      concat_ws(
        ' · ',
        initcap(r.role),
        b.name,
        br.name,
        w.name
      )

    from public.branch_roles r

    join public.branches br
      on br.id = r.branch_id

    join public.businesses b
      on b.id = br.business_id

    left join public.workers w
      on w.id = r.worker_id
      and w.branch_id = br.id

    union all

    -- REGISTERED CUSTOMERS

    select

      c.customer_id,

      'customer',

      null::text

    from (

      select customer_id
      from public.appointments
      where customer_id is not null

      union

      select customer_id
      from public.queue_tickets
      where customer_id is not null

    ) c

  ),

  -- COMBINE ACCOUNT ROLES

  grouped as (

    select

      m.user_id,

      array_agg(
        distinct m.kind
        order by m.kind
      ) as kinds,

      array_agg(
        m.detail
        order by m.detail
      ) filter (
        where m.detail is not null
      ) as details

    from memberships m

    group by m.user_id

  )

  -- LOAD ACCOUNTS

  select

    u.id,

    u.email::text,

    u.email_confirmed_at is not null,

    u.created_at,

    u.last_sign_in_at,

    coalesce(g.kinds, '{}'::text[]),

    coalesce(g.details, '{}'::text[]),

    count(*) over ()

  from auth.users u

  left join grouped g
    on g.user_id = u.id

  where u.deleted_at is null

    and (

      p_role = 'all'

      or p_role = any(g.kinds)

      or (
        p_role = 'customer_only'
        and g.kinds = array['customer']
      )

      or (
        p_role = 'none'
        and g.user_id is null
      )

      or (
        p_role = 'staff'
        and g.kinds && array[
          'manager',
          'receptionist',
          'worker'
        ]
      )

    )

    and (

      q = ''

      or strpos(lower(u.email::text), q) > 0

      or strpos(u.id::text, q) > 0

      or strpos(
        lower(array_to_string(g.details, ' ')),
        q
      ) > 0

    )

  order by u.created_at desc, u.id

  limit 20

  offset (p_page - 1) * 20;

end;
$$;

revoke all on function
  public.admin_user_directory(text, text, integer)
from public, anon, authenticated;

grant execute on function
  public.admin_user_directory(text, text, integer)
to authenticated;

commit;