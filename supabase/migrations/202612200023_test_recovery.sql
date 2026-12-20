begin;

grant select (created_at)
on public.test_checkouts
to authenticated;

create view public.unrecorded_test_checkouts
with (security_invoker = true) as

select
  c.business_id,
  c.reference,
  c.created_at,
  c.plan_code,
  c.billing_cycle,
  c.amount_pesewas

from public.test_checkouts c

where not exists (
  select 1
  from public.test_payments p
  where p.reference = c.reference
);

revoke all
on public.unrecorded_test_checkouts
from public, anon, authenticated;

grant select
on public.unrecorded_test_checkouts
to authenticated;

notify pgrst, 'reload schema';

commit;