begin;

-- PRIVATE ACCOUNT SUSPENSION HISTORY

create table dayloop_internal.account_suspensions (

  id uuid primary key default gen_random_uuid(),

  account_id uuid not null,

  suspended_by uuid not null,

  started_at timestamptz not null
    default clock_timestamp(),

  ends_at timestamptz,

  reason text not null
    check (
      char_length(btrim(reason)) between 5 and 500
    ),

  lifted_at timestamptz,

  lifted_by uuid,

  lift_reason text,

  -- PREVENT SELF-SUSPENSION

  check (
    account_id <> suspended_by
  ),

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
      and lifted_by <> account_id

      and lift_reason is not null

      and char_length(
        btrim(lift_reason)
      ) between 5 and 500
    )

  )

);

-- PROTECT SUSPENSION RECORDS

alter table dayloop_internal.account_suspensions
enable row level security;

revoke all
on dayloop_internal.account_suspensions
from public, anon, authenticated;

-- OPTIMISE ACCOUNT LOOKUPS

create index account_suspensions_lookup

on dayloop_internal.account_suspensions (
  account_id,
  ends_at
)

where lifted_at is null;

-- CHECK CURRENT ACCOUNT SUSPENSION

create function public.my_account_suspended()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$

  select exists (

    select 1

    from dayloop_internal.account_suspensions s

    where s.account_id = auth.uid()

      and s.started_at <= statement_timestamp()

      and s.lifted_at is null

      and (
        s.ends_at is null
        or s.ends_at > statement_timestamp()
      )

  );

$$;

-- RESTRICT FUNCTION ACCESS

revoke all on function
  public.my_account_suspended()
from public, anon, authenticated;

grant execute on function
  public.my_account_suspended()
to authenticated;

commit;