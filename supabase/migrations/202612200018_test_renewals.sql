begin;

create or replace function public.record_test_payment(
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

  -- Preserve existing trial or subscription time

  select period_end
  into starts
  from public.business_subscriptions
  where business_id = p_shop
    and status in ('trialing', 'active')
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
$$;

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