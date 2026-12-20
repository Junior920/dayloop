begin;

-- ==========================================
-- FREE TRIAL CONFIGURATION
-- ==========================================

alter table public.subscription_plans

  add column trial_days integer
    not null default 0

    check (
      trial_days between 0 and 90
    );


-- PROFESSIONAL PLAN FREE TRIAL

update public.subscription_plans

set trial_days = 14

where code = 'professional'
  and not published;


-- RECORD TRIAL USAGE

alter table public.business_subscriptions

  add column trial_started_at timestamptz;


-- ==========================================
-- START BUSINESS FREE TRIAL
-- ==========================================

create function public.start_business_trial(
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

    period_end =
      stamp + p.trial_days * interval '24 hours'

  from

    public.businesses b,

    public.subscription_plans p

  where s.business_id = p_business

    and b.id = s.business_id

    and b.owner_id = (
      select auth.uid()
    )

    and s.status = 'unassigned'

    and s.trial_started_at is null

    and p.code = 'professional'

    and p.published

    and p.trial_days > 0;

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


-- ==========================================
-- LIVE SUBSCRIPTION STATUS
-- ==========================================

create view public.subscription_overview

with (security_invoker = true)

as

select

  business_id,

  plan_code,

  billing_cycle,

  trial_started_at,

  period_start,

  period_end,

  -- GRACE PERIOD END DATE

  case

    when status = 'active'
      then period_end + interval '72 hours'

    when status = 'grace'
      then grace_until

  end as grace_ends_at,


  -- AUTOMATIC STATUS CALCULATION

  case

    -- EXPIRED FREE TRIAL

    when status = 'trialing'

      and statement_timestamp() >= period_end

      then 'expired'


    -- EXPIRED PAID SUBSCRIPTION

    when status = 'active'

      and statement_timestamp() >=
        period_end + interval '72 hours'

      then 'expired'


    -- PAID SUBSCRIPTION GRACE PERIOD

    when status = 'active'

      and statement_timestamp() >= period_end

      then 'grace'


    -- EXPIRED GRACE PERIOD

    when status = 'grace'

      and statement_timestamp() >= grace_until

      then 'expired'


    else status

  end as current_status

from public.business_subscriptions;


-- ==========================================
-- SUBSCRIPTION VIEW PERMISSIONS
-- ==========================================

revoke all on public.subscription_overview

from public, anon, authenticated;

grant select on public.subscription_overview

to authenticated;


notify pgrst, 'reload schema';

commit;