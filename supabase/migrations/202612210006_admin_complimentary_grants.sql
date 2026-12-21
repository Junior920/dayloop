begin;

-- SUPPORT COMPLIMENTARY GRANT HISTORY

alter table dayloop_internal.subscription_adjustments

  alter column previous_end drop not null,

  add column granted_plan text,

  add constraint adjustment_details_check check (

    (
      action_type = 'trial_extension'
      and previous_end is not null
      and granted_plan is null
    )

    or

    (
      action_type = 'complimentary_grant'
      and granted_plan is not null
    )

  );

-- GRANT COMPLIMENTARY ACCESS

create function public.admin_grant_complimentary(
  p_business uuid,
  p_plan text,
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

  actor uuid := auth.uid();

  old_end timestamptz;

  starts timestamptz;

  ends timestamptz;

  branch_limit integer;

  worker_limit integer;

begin

  -- VERIFY ADMINISTRATOR

  perform 1
  from dayloop_internal.platform_admins
  where user_id = actor
  for share;

  if not found then
    return 'denied';
  end if;

  -- VALIDATE REQUEST

  p_reason := regexp_replace(
    p_reason,
    '^\s+|\s+$',
    '',
    'g'
  );

  if p_business is null
    or p_days is null
    or p_days not between 1 and 90
    or p_reason is null
    or length(p_reason) not between 5 and 500
    or p_plan is null
    or p_plan not in (
      'starter',
      'standard',
      'professional'
    )
  then
    return 'invalid';
  end if;

  -- LOCK CURRENT SUBSCRIPTION

  select period_end
  into old_end

  from public.business_subscriptions

  where business_id = p_business

  for update;

  if not found
    or old_end is distinct from p_expected_end
  then
    return 'changed';
  end if;

  -- PROTECT EXISTING SUBSCRIPTIONS

  if not exists (

    select 1
    from public.subscription_overview

    where business_id = p_business

      and current_status in (
        'unassigned',
        'expired'
      )

  ) then

    return 'ineligible';

  end if;

  -- LOAD PLAN LIMITS

  select
    max_branches,
    max_workers

  into
    branch_limit,
    worker_limit

  from public.subscription_plans

  where code = p_plan
    and published
    and not custom_quote

  for share;

  if branch_limit is null
    or worker_limit is null
  then
    return 'invalid';
  end if;

  -- CHECK BUSINESS CAPACITY

  if (

    select count(*)
    from public.branches
    where business_id = p_business

  ) > branch_limit

  or (

    select count(*)

    from public.workers w

    join public.branches b
      on b.id = w.branch_id

    where b.business_id = p_business
      and w.active

  ) > worker_limit

  then

    return 'capacity';

  end if;

  -- CALCULATE ACCESS PERIOD

  starts := clock_timestamp();

  if old_end > starts then
    return 'ineligible';
  end if;

  ends :=
    starts + make_interval(hours => p_days * 24);

  -- ACTIVATE COMPLIMENTARY ACCESS

  update public.business_subscriptions

  set
    status = 'complimentary',
    plan_code = p_plan,
    billing_cycle = null,
    period_start = starts,
    period_end = ends,
    grace_until = null

  where business_id = p_business;

  -- RECORD ADMINISTRATIVE ACTION

  insert into dayloop_internal.subscription_adjustments (
    business_id,
    administrator_id,
    action_type,
    previous_end,
    new_end,
    days_added,
    reason,
    granted_plan
  )

  values (
    p_business,
    actor,
    'complimentary_grant',
    old_end,
    ends,
    p_days,
    p_reason,
    p_plan
  );

  return 'granted';

end;
$$;

-- RESTRICT FUNCTION ACCESS

revoke all on function
  public.admin_grant_complimentary(
    uuid, text, integer, text, timestamptz
  )
from public, anon, authenticated;

grant execute on function
  public.admin_grant_complimentary(
    uuid, text, integer, text, timestamptz
  )
to authenticated;

commit;