begin;

-- ==========================================
-- DAYLOOP SUBSCRIPTION PLANS
-- ==========================================

create table public.subscription_plans (

  code text primary key,

  name text not null,

  max_workers integer
    check (max_workers > 0),

  monthly_pesewas bigint
    check (monthly_pesewas >= 0),

  annual_pesewas bigint
    check (annual_pesewas >= 0),

  custom_quote boolean
    not null default false,

  published boolean
    not null default false,

  check (
    not published
    or custom_quote
    or monthly_pesewas is not null
    or annual_pesewas is not null
  )

);

-- INITIAL UNPUBLISHED PLANS

insert into public.subscription_plans (
  code,
  name,
  custom_quote
)

values

  ('starter', 'Starter', false),

  ('standard', 'Standard', false),

  ('professional', 'Professional', false),

  ('enterprise', 'Enterprise', true);


-- ==========================================
-- BUSINESS SUBSCRIPTIONS
-- ==========================================

create table public.business_subscriptions (

  business_id uuid primary key
    references public.businesses(id)
    on delete cascade,

  plan_code text
    references public.subscription_plans(code),

  status text not null default 'unassigned'

    check (
      status in (
        'unassigned',
        'trialing',
        'active',
        'grace',
        'expired',
        'cancelled'
      )
    ),

  billing_cycle text

    check (
      billing_cycle in (
        'monthly',
        'annual'
      )
    ),

  period_start timestamptz,

  period_end timestamptz,

  grace_until timestamptz,

  created_at timestamptz
    not null default now(),

  -- VALIDATE SUBSCRIPTION PERIOD

  check (

    (
      status = 'unassigned'

      and plan_code is null
      and billing_cycle is null
      and period_start is null
      and period_end is null
    )

    or

    (
      status <> 'unassigned'

      and plan_code is not null
      and period_start is not null
      and period_end is not null
      and period_end > period_start
    )

  ),

  -- REQUIRE BILLING CYCLE FOR PAID PLANS

  check (

    status not in ('active', 'grace')

    or billing_cycle is not null

  ),

  -- VALIDATE GRACE PERIOD

  check (

    (
      status = 'grace'

      and grace_until is not null
      and grace_until > period_end
    )

    or

    (
      status <> 'grace'
      and grace_until is null
    )

  )

);


-- ==========================================
-- ROW LEVEL SECURITY
-- ==========================================

alter table public.subscription_plans
enable row level security;

alter table public.business_subscriptions
enable row level security;


-- REMOVE DIRECT CUSTOMER MODIFICATION ACCESS

revoke all on

  public.subscription_plans,
  public.business_subscriptions

from public, anon, authenticated;


-- ALLOW AUTHORISED READ ACCESS

grant select on

  public.subscription_plans,
  public.business_subscriptions

to authenticated;


-- ONLY PUBLISHED PLANS ARE VISIBLE

create policy read_published_plans

on public.subscription_plans

for select

to authenticated

using (published);


-- OWNERS CAN READ THEIR OWN SUBSCRIPTIONS

create policy read_own_subscription

on public.business_subscriptions

for select

to authenticated

using (

  exists (

    select 1

    from public.businesses b

    where b.id =
      business_subscriptions.business_id

      and b.owner_id = (
        select auth.uid()
      )

  )

);


-- ==========================================
-- AUTOMATIC SUBSCRIPTION CREATION
-- ==========================================

create function public.init_business_subscription()

returns trigger

language plpgsql

security definer

set search_path = ''

as $$

begin

  insert into public.business_subscriptions (
    business_id
  )

  values (
    new.id
  )

  on conflict (business_id)
  do nothing;

  return new;

end;

$$;


-- PREVENT DIRECT FUNCTION EXECUTION

revoke all on function
  public.init_business_subscription()

from public, anon, authenticated;


-- AUTOMATICALLY REGISTER NEW BUSINESSES

create trigger init_business_subscription

after insert on public.businesses

for each row

execute function public.init_business_subscription();


-- ==========================================
-- REGISTER EXISTING BUSINESSES
-- ==========================================

insert into public.business_subscriptions (
  business_id
)

select id

from public.businesses

on conflict (business_id)
do nothing;


commit;