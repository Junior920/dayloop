begin;

-- CHECK SUBSCRIPTION CAPACITY

create function public.check_plan_capacity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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

  where s.business_id = shop;

  -- Allow initial branch setup

  if state = 'unassigned'
     and tg_table_name = 'branches' then

    cap := 1;

  elsif state is null
     or state not in ('trialing', 'active', 'grace')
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
$$;

revoke all
on function public.check_plan_capacity()
from public, anon, authenticated;

-- BRANCH CREATION

create trigger check_branch_capacity
after insert on public.branches
for each row
execute function public.check_plan_capacity();

-- WORKER CREATION

create trigger check_worker_capacity
after insert on public.workers
for each row
when (new.active)
execute function public.check_plan_capacity();

-- WORKER REACTIVATION

create trigger check_worker_reactivation
after update on public.workers
for each row
when (
  new.active
  and (
    not old.active
    or new.branch_id is distinct from old.branch_id
  )
)
execute function public.check_plan_capacity();

commit;