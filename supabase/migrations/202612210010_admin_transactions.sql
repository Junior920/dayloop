begin;

-- ADMINISTRATOR TRANSACTION DIRECTORY

create function public.admin_transactions(
  p_search text default '',
  p_status text default 'all',
  p_cycle text default 'all',
  p_page integer default 1
)
returns table (
  business_name text,
  reference uuid,
  transaction_id text,
  plan_code text,
  billing_cycle text,
  amount_pesewas bigint,
  payment_status text,
  created_at timestamptz,
  paid_at timestamptz,
  period_start timestamptz,
  period_end timestamptz,
  total_count bigint
)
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

    raise exception 'Access denied'
      using errcode = '42501';

  end if;

  -- VALIDATE FILTERS

  if p_page is null
    or p_page < 1
    or p_page > 1000000
    or length(coalesce(p_search, '')) > 100
    or p_status is null
    or p_status not in (
      'all',
      'recorded',
      'unrecorded'
    )
    or p_cycle is null
    or p_cycle not in (
      'all',
      'monthly',
      'annual'
    )
  then

    return;

  end if;

  -- LOAD TRANSACTIONS

  return query

  select

    b.name::text,

    c.reference,

    p.transaction_id::text,

    c.plan_code::text,

    c.billing_cycle::text,

    c.amount_pesewas,

    case
      when p.reference is not null
        then 'recorded'
      else 'unrecorded'
    end,

    c.created_at,

    p.paid_at,

    p.period_start,

    p.period_end,

    count(*) over ()

  from public.test_checkouts c

  join public.businesses b
    on b.id = c.business_id

  left join public.test_payments p
    on p.reference = c.reference
    and p.business_id = c.business_id

  where (

    strpos(
      lower(b.name),
      lower(trim(coalesce(p_search, '')))
    ) > 0

    or strpos(
      lower(c.reference::text),
      lower(trim(coalesce(p_search, '')))
    ) > 0

    or strpos(
      lower(coalesce(p.transaction_id, '')),
      lower(trim(coalesce(p_search, '')))
    ) > 0

  )

  and (

    p_status = 'all'

    or (
      p_status = 'recorded'
      and p.reference is not null
    )

    or (
      p_status = 'unrecorded'
      and p.reference is null
    )

  )

  and (

    p_cycle = 'all'
    or c.billing_cycle = p_cycle

  )

  order by
    c.created_at desc,
    c.reference desc

  limit 20

  offset ((p_page - 1) * 20);

end;
$$;

-- RESTRICT ACCESS

revoke all on function public.admin_transactions(
  text, text, text, integer
)
from public, anon, authenticated;

grant execute on function public.admin_transactions(
  text, text, text, integer
)
to authenticated;

commit;