begin;

create function public.preview_test_access(
  p_shop uuid,
  p_at timestamptz default now()
)

returns table (
  plan text,
  cycle text,
  state text,
  ends_at timestamptz,
  visits_allowed boolean
)

language sql
stable
security invoker
set search_path = ''

as $$

  select
    p.plan_code,
    p.billing_cycle,

    case
      when p.reference is null
        then 'no_payment'

      when p_at < p.period_end
        then 'active'

      when p_at < p.period_end + interval '168 hours'
        then 'grace'

      else 'expired'

    end,

    p.period_end,

    coalesce(
      p_at < p.period_end + interval '168 hours',
      false
    )

  from public.businesses b

  left join lateral (

    select
      reference,
      plan_code,
      billing_cycle,
      period_end

    from public.test_payments

    where business_id = b.id
      and paid_at <= p_at
      and period_start <= p_at

    order by
      period_end desc,
      period_start desc,
      paid_at desc,
      reference

    limit 1

  ) p on true

  where b.id = p_shop
    and b.owner_id = auth.uid()
    and p_at is not null;

$$;

revoke all on function public.preview_test_access(
  uuid, timestamptz
)
from public, anon, authenticated;

grant execute on function public.preview_test_access(
  uuid, timestamptz
)
to authenticated;

notify pgrst, 'reload schema';

commit;