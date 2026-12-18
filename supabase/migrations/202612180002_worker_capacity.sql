begin;

-- =====================================================
-- DAYLOOP WORKER CAPACITY SETTINGS
-- =====================================================

alter table public.workers

  add column max_customers smallint
    not null default 1
    check (max_customers between 1 and 5),

  add column allow_batch_calls boolean
    not null default false,

  add column allow_parallel boolean
    not null default false,

  add column allow_processing boolean
    not null default false,

  add constraint capacity_settings_valid
    check (
      max_customers > 1
      or (
        not allow_batch_calls
        and not allow_parallel
      )
    );


-- ALLOW OWNERS TO MANAGE CAPACITY
-- EXISTING OWNER SECURITY POLICIES REMAIN ACTIVE

grant insert (
  max_customers,
  allow_batch_calls,
  allow_parallel,
  allow_processing
),

update (
  max_customers,
  allow_batch_calls,
  allow_parallel,
  allow_processing
)

on public.workers

to authenticated;


-- REFRESH SUPABASE API CACHE

notify pgrst, 'reload schema';

commit;