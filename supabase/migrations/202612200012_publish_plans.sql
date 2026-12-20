begin;

-- PUBLISH DAYLOOP SUBSCRIPTION PLANS

update public.subscription_plans

set published = true

where code in (
  'starter',
  'standard',
  'professional',
  'enterprise'
);

commit;

-- VERIFY PUBLISHED PLANS

select
  name,
  round(monthly_pesewas / 100.0, 2) as monthly_ghs,
  round(annual_pesewas / 100.0, 2) as annual_ghs,
  trial_months,
  published

from public.subscription_plans

order by monthly_pesewas asc nulls last;