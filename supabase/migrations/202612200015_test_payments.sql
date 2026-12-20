begin;

-- VERIFIED TEST PAYMENTS

create table public.test_payments (

  reference uuid primary key
    references public.test_checkouts(reference),

  transaction_id text unique not null
    check (transaction_id ~ '^[0-9]{1,20}$'),

  business_id uuid not null,

  owner_id uuid not null,

  plan_code text not null,

  billing_cycle text not null,

  amount_pesewas bigint not null,

  paid_at timestamptz not null,

  period_start timestamptz not null,

  period_end timestamptz not null
    check (period_end > period_start)

);

-- PROTECT PAYMENT RECORDS

alter table public.test_payments
enable row level security;

revoke all on public.test_payments
from public, anon, authenticated;


-- RECORD VERIFIED PAYMENT

create function public.record_test_payment(
  p_ref uuid,
  p_owner uuid,
  p_shop uuid,
  p_tx text,
  p_amount bigint,
  p_paid timestamptz
)

returns jsonb

language plpgsql
security definer
set search_path = ''

as $$

declare

  c public.test_checkouts%rowtype;

  r public.test_payments%rowtype;

  starts timestamptz;

  ends timestamptz;

begin

  -- VERIFY BUSINESS OWNERSHIP

  perform 1
  from public.businesses

  where id = p_shop
    and owner_id = p_owner

  for update;

  if not found then
    return null;
  end if;


  -- VERIFY ORIGINAL CHECKOUT

  select * into c

  from public.test_checkouts

  where reference = p_ref

    and business_id = p_shop

    and owner_id = p_owner

    and currency = 'GHS'

    and amount_pesewas = p_amount;

  if not found or p_paid is null then
    return null;
  end if;


  -- PREVENT DUPLICATE PAYMENT CREDIT

  select * into r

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


  -- CALCULATE TEST SUBSCRIPTION PERIOD

  select greatest(
    p_paid,
    max(period_end)
  )

  into starts

  from public.test_payments

  where business_id = p_shop

    and plan_code = c.plan_code

    and owner_id = p_owner;


  ends := (

    (starts at time zone 'Africa/Accra')

    + make_interval(

      months => case c.billing_cycle

        when 'annual' then 12

        else 1

      end

    )

  ) at time zone 'Africa/Accra';


  -- SAVE PAYMENT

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

$$;


-- SERVER-ONLY PAYMENT RECORDING

revoke all on function public.record_test_payment(
  uuid, uuid, uuid, text, bigint, timestamptz
)

from public, anon, authenticated;

grant execute on function public.record_test_payment(
  uuid, uuid, uuid, text, bigint, timestamptz
)

to service_role;

notify pgrst, 'reload schema';

commit;