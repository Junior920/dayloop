begin;

-- ADMINISTRATIVE SUBSCRIPTION HISTORY

create table dayloop_internal.subscription_adjustments (

  id uuid primary key default gen_random_uuid(),

  business_id uuid not null,

  administrator_id uuid not null,

  action_type text not null,

  previous_end timestamptz not null,

  new_end timestamptz not null,

  days_added integer not null
    check (days_added between 1 and 90),

  reason text not null
    check (char_length(btrim(reason)) between 5 and 500),

  created_at timestamptz not null default now(),

  check (new_end > previous_end)

);

alter table dayloop_internal.subscription_adjustments
enable row level security;

revoke all
on dayloop_internal.subscription_adjustments
from public, anon, authenticated;

create index subscription_adjustment_history
on dayloop_internal.subscription_adjustments (
  business_id,
  created_at desc
);

-- EXTEND AN EXISTING FREE TRIAL

create function public.admin_extend_trial(
  p_business uuid,
  p_days integer,
  p_reason text,
  p_expected_end timestamptz
)

returns text

language plpgsql
security definer
set search_path = ''

as $$
declare

  administrator uuid := auth.uid();

  previous_end timestamptz;

  updated_end timestamptz;

  current_state text;

begin

  -- VERIFY ADMINISTRATOR

  perform 1
  from dayloop_internal.platform_admins
  where user_id = administrator
  for share;

  if not found then
    return 'denied';
  end if;

  -- VALIDATE REQUEST

  if p_business is null
    or p_days is null
    or p_days < 1
    or p_days > 90
    or p_reason is null
    or char_length(btrim(p_reason)) < 5
    or char_length(btrim(p_reason)) > 500
    or p_expected_end is null
  then
    return 'invalid';
  end if;

  -- LOCK SUBSCRIPTION DURING ADJUSTMENT

  select
    s.status,
    s.period_end

  into
    current_state,
    previous_end

  from public.business_subscriptions s

  where s.business_id = p_business

  for update;

  if not found then
    return 'missing';
  end if;

  -- ONLY ACTIVE FREE TRIALS

  if current_state <> 'trialing'
    or previous_end is null
    or previous_end <= clock_timestamp()
  then
    return 'ineligible';
  end if;

  -- PREVENT DUPLICATE OR OUTDATED REQUESTS

  if previous_end is distinct from p_expected_end then
    return 'changed';
  end if;

  -- CALCULATE NEW EXPIRY DATE

  updated_end :=
    previous_end + make_interval(hours => p_days * 24);

  -- UPDATE TRIAL

  update public.business_subscriptions

  set period_end = updated_end

  where business_id = p_business;

  -- RECORD ADMINISTRATIVE ACTION

  insert into dayloop_internal.subscription_adjustments (
    business_id,
    administrator_id,
    action_type,
    previous_end,
    new_end,
    days_added,
    reason
  )

  values (
    p_business,
    administrator,
    'trial_extension',
    previous_end,
    updated_end,
    p_days,
    btrim(p_reason)
  );

  return 'extended';

end;
$$;

-- RESTRICT FUNCTION ACCESS

revoke all on function public.admin_extend_trial(
  uuid,
  integer,
  text,
  timestamptz
)
from public, anon, authenticated;

grant execute on function public.admin_extend_trial(
  uuid,
  integer,
  text,
  timestamptz
)
to authenticated;

notify pgrst, 'reload schema';

commit;