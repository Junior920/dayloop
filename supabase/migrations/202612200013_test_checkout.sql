begin;

-- ==========================================
-- DAYLOOP TEST CHECKOUT RECORDS
-- ==========================================

create table public.test_checkouts (

  reference uuid primary key
    default gen_random_uuid(),

  business_id uuid not null
    references public.businesses(id)
    on delete cascade,

  owner_id uuid not null,

  plan_code text not null
    references public.subscription_plans(code),

  billing_cycle text not null
    check (
      billing_cycle in ('monthly', 'annual')
    ),

  amount_pesewas bigint not null
    check (amount_pesewas > 0),

  currency text not null default 'GHS'
    check (currency = 'GHS'),

  created_at timestamptz not null
    default clock_timestamp()

);


-- RECENT CHECKOUT LOOKUP

create index test_checkout_recent

on public.test_checkouts (
  business_id,
  created_at desc
);


-- PROTECT CHECKOUT RECORDS

alter table public.test_checkouts
enable row level security;

revoke all on public.test_checkouts
from public, anon, authenticated;


-- ==========================================
-- PREPARE SECURE CHECKOUT
-- ==========================================

create function public.prepare_test_checkout(
  p_business uuid,
  p_plan text,
  p_cycle text,
  p_expected bigint
)

returns jsonb

language plpgsql
security definer
set search_path = ''

as $$

declare

  who uuid := auth.uid();

  price bigint;

  ref uuid;

begin

  -- VERIFY BUSINESS OWNERSHIP

  perform 1

  from public.businesses

  where id = p_business
    and owner_id = who

  for update;

  if not found then
    return null;
  end if;


  -- RETRIEVE ACTUAL SUBSCRIPTION PRICE

  select

    case p_cycle

      when 'monthly'
        then monthly_pesewas

      when 'annual'
        then annual_pesewas

    end

  into price

  from public.subscription_plans

  where code = p_plan

    and published

    and not custom_quote;


  -- REJECT INVALID OR CHANGED PRICES

  if price is null
    or price <= 0
    or price is distinct from p_expected

  then

    return null;

  end if;


  -- PREVENT RAPID DUPLICATE ATTEMPTS

  if exists (

    select 1

    from public.test_checkouts

    where business_id = p_business

      and created_at >
        clock_timestamp() - interval '30 seconds'

  ) then

    return jsonb_build_object(
      'busy', true
    );

  end if;


  -- CREATE CHECKOUT REFERENCE

  insert into public.test_checkouts (
    business_id,
    owner_id,
    plan_code,
    billing_cycle,
    amount_pesewas
  )

  values (
    p_business,
    who,
    p_plan,
    p_cycle,
    price
  )

  returning reference into ref;


  return jsonb_build_object(

    'reference', ref,

    'amount', price,

    'owner', who

  );

end;

$$;


-- FUNCTION PERMISSIONS

revoke all on function
  public.prepare_test_checkout(
    uuid, text, text, bigint
  )

from public, anon, authenticated;

grant execute on function
  public.prepare_test_checkout(
    uuid, text, text, bigint
  )

to authenticated;

notify pgrst, 'reload schema';

commit;