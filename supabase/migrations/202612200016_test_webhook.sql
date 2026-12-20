-- ALLOW SERVER-SIDE CHECKOUT LOOKUP

grant select (
  reference,
  business_id,
  owner_id,
  plan_code,
  billing_cycle,
  amount_pesewas,
  currency
)

on public.test_checkouts

to service_role;