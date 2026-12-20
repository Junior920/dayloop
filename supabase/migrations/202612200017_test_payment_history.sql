begin;

create policy owner_read_test_payments
on public.test_payments
for select to authenticated
using (
  owner_id = (select auth.uid())
  and exists (
    select 1
    from public.businesses b
    where b.id = test_payments.business_id
      and b.owner_id = (select auth.uid())
  )
);

grant select (
  business_id,
  reference,
  transaction_id,
  plan_code,
  billing_cycle,
  amount_pesewas,
  paid_at,
  period_start,
  period_end
)
on public.test_payments to authenticated;

create index test_payments_history_idx
on public.test_payments (
  business_id,
  paid_at desc,
  reference
);

notify pgrst, 'reload schema';

commit;