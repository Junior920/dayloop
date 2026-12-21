begin;

set local lock_timeout = '5s';

-- PRIVATE BUSINESS SUSPENSION HISTORY

create table dayloop_internal.business_suspensions (

  id uuid primary key default gen_random_uuid(),

  business_id uuid not null,

  suspended_by uuid not null,

  started_at timestamptz not null
    default clock_timestamp(),

  ends_at timestamptz,

  reason text not null
    check (
      length(btrim(reason)) between 5 and 500
    ),

  lifted_at timestamptz,

  lifted_by uuid,

  lift_reason text,

  -- VALIDATE SUSPENSION PERIOD

  check (
    ends_at is null
    or ends_at > started_at
  ),

  -- VALIDATE REACTIVATION DETAILS

  check (

    (
      lifted_at is null
      and lifted_by is null
      and lift_reason is null
    )

    or

    (
      lifted_at is not null

      and lifted_at >= started_at

      and lifted_by is not null

      and lift_reason is not null

      and length(
        btrim(lift_reason)
      ) between 5 and 500
    )

  )

);

-- PROTECT ADMINISTRATIVE RECORDS

alter table dayloop_internal.business_suspensions
enable row level security;

revoke all
on dayloop_internal.business_suspensions
from public, anon, authenticated;

-- OPTIMISE SUSPENSION LOOKUPS

create index business_suspensions_lookup

on dayloop_internal.business_suspensions (
  business_id,
  ends_at
)

where lifted_at is null;

-- CHECK BUSINESS SUSPENSION STATUS

create function dayloop_internal.business_suspended(
  p_business uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$

  select exists (

    select 1

    from dayloop_internal.business_suspensions s

    where s.business_id = p_business

      and s.lifted_at is null

      and s.started_at <= statement_timestamp()

      and (
        s.ends_at is null
        or s.ends_at > statement_timestamp()
      )

  );

$$;

revoke all on function
  dayloop_internal.business_suspended(uuid)
from public, anon, authenticated;

-- PREVENT NEW VISITS TO SUSPENDED BUSINESSES

create function dayloop_internal.check_business_visit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin

  if exists (

    select 1

    from public.branches br

    where br.id = new.branch_id

      and dayloop_internal.business_suspended(
        br.business_id
      )

  ) then

    raise exception 'New visits unavailable'
      using errcode = 'DL003';

  end if;

  return new;

end;
$$;

revoke all on function
  dayloop_internal.check_business_visit()
from public, anon, authenticated;

-- PROTECT NEW APPOINTMENTS

create trigger "01_business_booking_access"

before insert on public.appointments

for each row

execute function
  dayloop_internal.check_business_visit();

-- PROTECT NEW QUEUE ENTRIES AND WALK-INS

create trigger "01_business_queue_access"

before insert on public.queue_tickets

for each row

execute function
  dayloop_internal.check_business_visit();

commit;