begin;

-- CONFIGURE FREE TRIAL DURATION

alter table public.subscription_plans
  add column if not exists trial_days
  integer not null default 0
  check (trial_days between 0 and 90);

alter table public.subscription_plans
  add column if not exists trial_months
  integer not null default 0
  check (trial_months between 0 and 12);

update public.subscription_plans

set
  trial_days = 0,
  trial_months = 1

where code = 'professional';


-- TRACK TRIAL USAGE

alter table public.business_subscriptions

  add column if not exists
  trial_started_at timestamptz;


-- START ONE-MONTH FREE TRIAL

create or replace function public.start_business_trial(
  p_business uuid
)

returns boolean

language plpgsql
security definer
set search_path = ''

as $$

declare

  stamp timestamptz := statement_timestamp();

begin

  update public.business_subscriptions s

  set

    status = 'trialing',

    plan_code = p.code,

    trial_started_at = stamp,

    period_start = stamp,

    period_end = (
      (stamp at time zone 'Africa/Accra')
      + make_interval(months => p.trial_months)
    ) at time zone 'Africa/Accra'

  from
    public.businesses b,
    public.subscription_plans p

  where s.business_id = p_business

    and b.id = s.business_id

    and b.owner_id = (select auth.uid())

    and s.status = 'unassigned'

    and s.trial_started_at is null

    and p.code = 'professional'

    and p.published

    and p.trial_months > 0;

  return found;

end;

$$;


-- FUNCTION PERMISSIONS

revoke all on function
  public.start_business_trial(uuid)

from public, anon, authenticated;

grant execute on function
  public.start_business_trial(uuid)

to authenticated;


-- UPDATE EXISTING GRACE PERIODS

update public.business_subscriptions

set grace_until =
  period_end + interval '168 hours'

where status = 'grace';


-- LIVE SUBSCRIPTION STATUS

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

  end as grace_ends_at,

  case

    when status = 'trialing'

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


-- VIEW PERMISSIONS

revoke all on public.subscription_overview

from public, anon, authenticated;

grant select on public.subscription_overview

to authenticated;

notify pgrst, 'reload schema';

commit;