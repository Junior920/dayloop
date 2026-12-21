begin;

-- ADMINISTRATOR PAYMENT TRENDS

create function public.admin_payment_trends()
returns table (
  grain text,
  starts_on date,
  payments bigint,
  pesewas bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare

  stamp timestamptz := statement_timestamp();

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

  return query

  -- DEFINE REPORTING PERIODS

  with spans(unit, step_size, n) as (

    values
      ('day', interval '1 day', 7),
      ('week', interval '1 week', 8),
      ('month', interval '1 month', 12)

  ),

  -- GENERATE GHANA CALENDAR PERIODS

  buckets as (

    select

      unit,

      step_size,

      date_trunc(
        unit,
        stamp at time zone 'Africa/Accra'
      ) - i * step_size as t

    from spans

    cross join lateral
      generate_series(0, n - 1) as g(i)

  )

  -- AGGREGATE TEST PAYMENTS

  select

    b.unit,

    b.t::date,

    count(p.paid_at),

    coalesce(
      sum(p.amount_pesewas),
      0
    )::bigint

  from buckets b

  left join public.test_payments p

    on p.paid_at >= (
      b.t at time zone 'Africa/Accra'
    )

    and p.paid_at < (
      (b.t + b.step_size)
      at time zone 'Africa/Accra'
    )

    and p.paid_at <= stamp

  group by b.unit, b.t

  order by b.unit, b.t;

end;
$$;

-- RESTRICT ACCESS

revoke all on function
  public.admin_payment_trends()
from public, anon, authenticated;

grant execute on function
  public.admin_payment_trends()
to authenticated;

commit;