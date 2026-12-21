begin;

-- PAYMENT ANALYTICS BY SUBSCRIPTION PLAN

create function public.admin_plan_analytics()
returns table (
  plan_code text,
  plan_name text,
  payment_count bigint,
  total_pesewas bigint,
  monthly_pesewas bigint,
  annual_pesewas bigint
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

  -- AGGREGATE RECORDED TEST PAYMENTS

  return query

  select

    s.code::text,

    s.name::text,

    count(p.reference),

    coalesce(
      sum(p.amount_pesewas),
      0
    )::bigint,

    coalesce(
      sum(p.amount_pesewas) filter (
        where p.billing_cycle = 'monthly'
      ),
      0
    )::bigint,

    coalesce(
      sum(p.amount_pesewas) filter (
        where p.billing_cycle = 'annual'
      ),
      0
    )::bigint

  from public.subscription_plans s

  left join public.test_payments p
    on p.plan_code = s.code

  where (
    (s.published and not s.custom_quote)
    or p.reference is not null
  )

  group by s.code, s.name

  order by
    coalesce(sum(p.amount_pesewas), 0) desc,
    s.name;

end;
$$;

-- RESTRICT ACCESS

revoke all on function
  public.admin_plan_analytics()
from public, anon, authenticated;

grant execute on function
  public.admin_plan_analytics()
to authenticated;

commit;