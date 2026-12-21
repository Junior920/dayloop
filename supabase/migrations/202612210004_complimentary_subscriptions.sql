begin;

-- ALLOW COMPLIMENTARY SUBSCRIPTIONS

alter table public.business_subscriptions
drop constraint business_subscriptions_status_check;

alter table public.business_subscriptions
add constraint business_subscriptions_status_check
check (
  status in (
    'unassigned',
    'trialing',
    'active',
    'grace',
    'expired',
    'cancelled',
    'complimentary'
  )
);

-- COMPLIMENTARY ACCESS HAS NO BILLING CYCLE

alter table public.business_subscriptions
add constraint complimentary_billing_check
check (
  status <> 'complimentary'
  or billing_cycle is null
);

-- UPDATE SUBSCRIPTION LIFECYCLE

create or replace view public.subscription_overview
with (security_invoker = true)
as

select
  business_id,
  plan_code,
  billing_cycle,
  trial_started_at,
  period_start,
  period_end,

  case
    when status = 'active'
      then period_end + interval '168 hours'

    when status = 'grace'
      then grace_until

    else null::timestamptz
  end as grace_ends_at,

  case

    when status in ('trialing', 'complimentary')
      and statement_timestamp() >= period_end
      then 'expired'

    when status = 'active'
      and statement_timestamp() >=
        period_end + interval '168 hours'
      then 'expired'

    when status = 'active'
      and statement_timestamp() >= period_end
      then 'grace'

    when status = 'grace'
      and statement_timestamp() >= grace_until
      then 'expired'

    else status

  end as current_status

from public.business_subscriptions;

commit;