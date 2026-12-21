begin;

-- ADMINISTRATOR PAYMENT OVERVIEW

create function public.admin_payment_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare

  month_start timestamptz;

  year_start timestamptz;

  stamp timestamptz := statement_timestamp();

begin

  -- VERIFY PLATFORM ADMINISTRATOR

  if not exists (

    select 1
    from dayloop_internal.platform_admins
    where user_id = auth.uid()

  ) then

    return null;

  end if;

  -- GHANA CALENDAR PERIODS

  month_start := date_trunc(
    'month',
    stamp at time zone 'Africa/Accra'
  ) at time zone 'Africa/Accra';

  year_start := date_trunc(
    'year',
    stamp at time zone 'Africa/Accra'
  ) at time zone 'Africa/Accra';

  -- PAYMENT STATISTICS

  return jsonb_build_object(

    'live_reporting_available',
    false,

    'test_payments',
    count(*),

    'test_total_pesewas',
    coalesce(sum(p.amount_pesewas), 0),

    'test_month_pesewas',
    coalesce(
      sum(p.amount_pesewas) filter (
        where p.paid_at >= month_start
          and p.paid_at <= stamp
      ),
      0
    ),

    'test_year_pesewas',
    coalesce(
      sum(p.amount_pesewas) filter (
        where p.paid_at >= year_start
          and p.paid_at <= stamp
      ),
      0
    ),

    'test_businesses',
    count(distinct p.business_id),

    'monthly_payments',
    count(*) filter (
      where p.billing_cycle = 'monthly'
    ),

    'annual_payments',
    count(*) filter (
      where p.billing_cycle = 'annual'
    ),

    'total_checkouts',
    (
      select count(*)
      from public.test_checkouts
    ),

    'unrecorded_checkouts',
    (
      select count(*)
      from public.test_checkouts c

      where not exists (
        select 1
        from public.test_payments t
        where t.reference = c.reference
      )
    ),

    'latest_payment',
    max(p.paid_at)

  )

  from public.test_payments p;

end;
$$;

-- RESTRICT ACCESS

revoke all on function
  public.admin_payment_overview()
from public, anon, authenticated;

grant execute on function
  public.admin_payment_overview()
to authenticated;

commit;