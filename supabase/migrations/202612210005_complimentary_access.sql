-- Dayloop 11D.4. Run after 202612210004_complimentary_subscriptions.sql.
-- Update existing functions in place. No grants of complimentary time or payments.
begin;
set local lock_timeout = '5s';

do $check$
begin
  if position('complimentary' in pg_get_viewdef('public.subscription_overview'::regclass)) = 0
     or not exists (
       select 1 from pg_constraint
       where conrelid = 'public.business_subscriptions'::regclass
         and conname = 'complimentary_billing_check'
     ) then
    raise exception 'Check migration 202612210004 before continuing';
  end if;
  if to_regprocedure('dayloop_internal.check_new_visit()') is null
     or to_regprocedure('public.check_plan_capacity()') is null
     or to_regprocedure('public.owner_summary(uuid,uuid,integer)') is null
     or to_regprocedure('public.platform_overview()') is null
     or to_regprocedure('public.send_subscription_reminders()') is null
     or to_regprocedure('public.record_test_payment(uuid,uuid,uuid,text,bigint,timestamptz)') is null then
    raise exception 'Missing original function. Check schema before continuing';
  end if;
end;
$check$;

CREATE OR REPLACE FUNCTION dayloop_internal.check_new_visit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin

  if not exists (

    select 1

    from public.branches b

    join public.subscription_overview s
      on s.business_id = b.business_id

    where b.id = new.branch_id

      and s.current_status in (
        'trialing',
        'active',
        'grace',
        'complimentary'
      )

      and s.period_start <= statement_timestamp()

  ) then

    raise exception 'New visits unavailable'
      using errcode = 'DL003';

  end if;

  return new;

end;
$function$;

CREATE OR REPLACE FUNCTION public.check_plan_capacity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  shop uuid;
  state text;
  cap integer;
  used bigint;
begin

  -- Identify the business

  if tg_table_name = 'branches' then

    shop := new.business_id;

  else

    select business_id
    into strict shop
    from public.branches
    where id = new.branch_id;

  end if;

  -- Serialize capacity checks

  perform 1
  from public.business_subscriptions
  where business_id = shop
  for update;

  -- Read current subscription limits

  select
    s.current_status,

    case
      when tg_table_name = 'branches'
        then p.max_branches
      else p.max_workers
    end

  into state, cap

  from public.subscription_overview s

  left join public.subscription_plans p
    on p.code = s.plan_code

  where s.business_id = shop
    and (s.current_status <> 'complimentary' or s.period_start <= statement_timestamp());

  -- Allow initial branch setup

  if state = 'unassigned'
     and tg_table_name = 'branches' then

    cap := 1;

  elsif state is null
     or state not in ('trialing', 'active', 'grace', 'complimentary')
     or cap is null then

    raise exception
      'Check subscription access and limits'
      using errcode = 'DL001';

  end if;

  -- Count existing branches or active workers

  if tg_table_name = 'branches' then

    select count(*)
    into used
    from public.branches
    where business_id = shop;

  else

    select count(*)
    into used
    from public.workers w

    join public.branches b
      on b.id = w.branch_id

    where b.business_id = shop
      and w.active;

  end if;

  -- Reject additions above the permitted limit

  if used > cap then

    raise exception
      'Plan limit reached'
      using errcode = 'DL002';

  end if;

  return new;

end;
$function$;

CREATE OR REPLACE FUNCTION public.owner_summary(p_shop uuid, p_branch uuid, p_days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin

  if exists (
    select 1

    from public.subscription_overview s

    join public.subscription_plans p
      on p.code = s.plan_code

    join public.businesses b
      on b.id = s.business_id

    where s.business_id = p_shop

      and b.owner_id = auth.uid()

      and s.current_status in (
        'trialing',
        'active',
        'grace',
        'complimentary'
      )

      and (s.current_status <> 'complimentary' or s.period_start <= statement_timestamp())
      and p.advanced_reports

  ) then

    return dayloop_internal.owner_summary(
      p_shop,
      p_branch,
      p_days
    );

  end if;

  return null;

end;
$function$;

CREATE OR REPLACE FUNCTION public.platform_overview()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin

  -- VERIFY PLATFORM ADMINISTRATOR

  if not exists (

    select 1
    from dayloop_internal.platform_admins
    where user_id = auth.uid()

  ) then

    return null;

  end if;

  -- PLATFORM OVERVIEW

  return jsonb_build_object(

    'Registered accounts',
    (
      select count(*)
      from auth.users
    ),

    'Businesses',
    (
      select count(*)
      from public.businesses
    ),

    'Branches',
    (
      select count(*)
      from public.branches
    ),

    'Active workers',
    (
      select count(*)
      from public.workers
      where active
    ),

    'Free trials',
    count(*) filter (
      where current_status = 'trialing'
    ),

    'Active subscriptions',
    count(*) filter (
      where current_status = 'active'
    ),

    'Complimentary subscriptions',
    count(*) filter (
      where current_status = 'complimentary'
    ),

    'In grace period',
    count(*) filter (
      where current_status = 'grace'
    ),

    'Expired',
    count(*) filter (
      where current_status = 'expired'
    ),

    'Cancelled',
    count(*) filter (
      where current_status = 'cancelled'
    ),

    'No plan',
    count(*) filter (
      where current_status = 'unassigned'
    )

  )

  from public.subscription_overview;

end;
$function$;

CREATE OR REPLACE FUNCTION public.record_test_payment(p_ref uuid, p_owner uuid, p_shop uuid, p_tx text, p_amount bigint, p_paid timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  c public.test_checkouts%rowtype;
  r public.test_payments%rowtype;
  starts timestamptz;
  ends timestamptz;
begin

  -- Verify business ownership

  perform 1
  from public.businesses
  where id = p_shop
    and owner_id = p_owner
  for update;

  if not found then
    return null;
  end if;

  -- Verify checkout details

  select *
  into c
  from public.test_checkouts
  where reference = p_ref
    and business_id = p_shop
    and owner_id = p_owner
    and currency = 'GHS'
    and amount_pesewas = p_amount;

  if not found or p_paid is null then
    return null;
  end if;

  -- Prevent duplicate payments

  select *
  into r
  from public.test_payments
  where reference = p_ref;

  if found then

    if r.transaction_id is distinct from p_tx then
      return null;
    end if;

    return jsonb_build_object(
      'repeat', true,
      'ends', r.period_end
    );

  end if;

  -- Preserve existing trial, paid or complimentary time

  select period_end
  into starts
  from public.business_subscriptions
  where business_id = p_shop
    and status in ('trialing', 'active', 'complimentary')
  for update;

  -- Preserve previous test payment periods
  -- across all subscription plans

  select greatest(
    p_paid,
    starts,
    max(period_end)
  )
  into starts
  from public.test_payments
  where business_id = p_shop
    and owner_id = p_owner;

  -- Calculate the new billing period

  ends := (
    (starts at time zone 'Africa/Accra')
    +
    make_interval(
      months => case c.billing_cycle
        when 'annual' then 12
        else 1
      end
    )
  ) at time zone 'Africa/Accra';

  -- Record verified test payment

  insert into public.test_payments
  values (
    p_ref,
    p_tx,
    p_shop,
    p_owner,
    c.plan_code,
    c.billing_cycle,
    c.amount_pesewas,
    p_paid,
    starts,
    ends
  );

  return jsonb_build_object(
    'repeat', false,
    'ends', ends
  );

end;
$function$;

CREATE OR REPLACE FUNCTION public.send_subscription_reminders()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  total integer;
begin

  with periods as (

    select
      b.id,
      b.owner_id,
      b.name,
      s.current_status as state,

      case
        when s.current_status in ('grace','expired')
          then coalesce(s.grace_ends_at,s.period_end)
        else s.period_end
      end as deadline

    from public.subscription_overview s

    join public.businesses b
      on b.id = s.business_id

    where s.current_status in (
      'trialing',
      'complimentary',
      'active',
      'grace',
      'expired'
    )

  ),

  due as (

    select *,

      case
        when state = 'expired' then 'expired'

        when deadline <= now() + interval '24 hours'
          then '1'

        when deadline <= now() + interval '72 hours'
          then '3'

        else '7'

      end as stage

    from periods

    where deadline > now() - interval '24 hours'
      and deadline <= now() + interval '168 hours'

  ),

  fresh as (

    insert into dayloop_internal.subscription_alerts(
      shop,
      deadline,
      stage
    )

    select
      id,
      deadline,
      state || stage

    from due

    on conflict do nothing

    returning shop

  )

  insert into public.notifications(
    recipient,
    title,
    detail
  )

  select
    d.owner_id,

    case d.state

      when 'expired'
        then 'Subscription access expired'

      when 'grace'
        then 'Payment grace period ending'

      when 'complimentary'
        then 'Complimentary access ending'

      when 'trialing'
        then 'Free trial ending'

      else 'Subscription period ending'

    end,

    d.name || ' · ' ||

    case
      when d.state = 'expired' then 'Ended '
      else 'Ends '
    end ||

    to_char(
      d.deadline at time zone 'Africa/Accra',
      'DD Mon YYYY, HH24:MI'
    )

    || ' Ghana time. Open Dashboard → Subscription.'

  from due d

  join fresh f
    on f.shop = d.id;

  get diagnostics total = row_count;

  return total;

end;
$function$;

commit;
