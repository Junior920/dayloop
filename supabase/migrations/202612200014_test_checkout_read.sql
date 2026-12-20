begin;

-- ALLOW OWNERS TO READ THEIR CHECKOUT RECORDS

create policy owner_read_test_checkout

on public.test_checkouts

for select

to authenticated

using (

  owner_id = (select auth.uid())

  and exists (

    select 1

    from public.businesses b

    where b.id = test_checkouts.business_id

      and b.owner_id = (select auth.uid())

  )

);


-- RESTRICT ACCESS TO REQUIRED COLUMNS

grant select (

  reference,
  business_id,
  plan_code,
  billing_cycle,
  amount_pesewas,
  currency

)

on public.test_checkouts

to authenticated;


notify pgrst, 'reload schema';

commit;