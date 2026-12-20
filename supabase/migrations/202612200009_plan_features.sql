begin;

-- ADD SUBSCRIPTION FEATURE SETTINGS

alter table public.subscription_plans

  add column max_branches integer
    check (max_branches > 0),

  add column branch_desk boolean
    not null default false,

  add column advanced_reports boolean
    not null default false;


-- CONFIGURE DRAFT SUBSCRIPTION PLANS

do $$

declare
  changed integer;

begin

  update public.subscription_plans p

  set
    max_workers = d.workers,

    max_branches = d.branches,

    monthly_pesewas = d.monthly,

    annual_pesewas = d.monthly * 10,

    branch_desk = d.desk,

    advanced_reports = d.reports

  from (

    values

      (
        'starter',
        1,
        1,
        5000,
        false,
        false
      ),

      (
        'standard',
        5,
        1,
        10000,
        true,
        false
      ),

      (
        'professional',
        15,
        3,
        20000,
        true,
        true
      ),

      (
        'enterprise',
        null,
        null,
        null,
        true,
        true
      )

  ) as d(
    code,
    workers,
    branches,
    monthly,
    desk,
    reports
  )

  where p.code = d.code

    and not p.published

    and p.max_workers is null

    and p.monthly_pesewas is null

    and p.annual_pesewas is null

    and p.custom_quote = (
      d.code = 'enterprise'
    );

  -- VERIFY ALL FOUR PLANS WERE UPDATED

  get diagnostics changed = row_count;

  if changed <> 4 then

    raise exception
      'Expected four unchanged draft plans. Check the plan settings.';

  end if;

end;

$$;

commit;