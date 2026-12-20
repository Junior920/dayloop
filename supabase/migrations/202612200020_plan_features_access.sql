begin;

-- PRIVATE FEATURE ACCESS SCHEMA

create schema if not exists dayloop_internal;

revoke all on schema dayloop_internal
from public, anon, authenticated;

-- SUBSCRIPTION-AWARE BRANCH ROLES

create view dayloop_internal.desk_roles as

select r.*

from public.branch_roles r

where exists (
  select 1

  from public.branches b

  join public.subscription_overview s
    on s.business_id = b.business_id

  join public.subscription_plans p
    on p.code = s.plan_code

  where b.id = r.branch_id

    and s.current_status in (
      'trialing',
      'active',
      'grace'
    )

    and p.branch_desk
);

revoke all on dayloop_internal.desk_roles
from public, anon, authenticated;

-- APPLY PLAN CHECKS TO EXISTING DESK FUNCTIONS

do $$
declare
  sig text;
  body text;
  updated text;
begin

  foreach sig in array array[
    'branch_desk()',
    'desk_update(uuid,date,text,uuid,timestamptz)',
    'staff_walkins(uuid,date,uuid,uuid,uuid,integer,text[],text)',
    'desk_ticket_action(uuid,uuid,text,text)',
    'transfer_waiting(uuid,uuid,uuid,uuid,boolean)',
    'manager_team(uuid)',
    'manager_mode(uuid,uuid,date,text,text)'
  ] loop

    body := pg_get_functiondef(
      ('public.' || sig)::regprocedure
    );

    updated := regexp_replace(
      body,
      'public[.]branch_roles\M',
      'dayloop_internal.desk_roles',
      'gi'
    );

    if updated = body then
      raise exception
        'Unexpected role check in %', sig;
    end if;

    execute updated;

  end loop;

end;
$$;

-- PROTECT ADVANCED ANALYTICS

alter function public.owner_summary(
  uuid, uuid, integer
)
set schema dayloop_internal;

revoke all on function
dayloop_internal.owner_summary(
  uuid, uuid, integer
)
from public, anon, authenticated;

-- SUBSCRIPTION-AWARE REPORT ACCESS

create function public.owner_summary(
  p_shop uuid,
  p_branch uuid,
  p_days integer
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin

  if exists (
    select 1

    from public.subscription_overview s

    join public.subscription_plans p
      on p.code = s.plan_code

    join public.businesses b
      on b.id = s.business_id

    where s.business_id = p_shop

      and b.owner_id = auth.uid()

      and s.current_status in (
        'trialing',
        'active',
        'grace'
      )

      and p.advanced_reports

  ) then

    return dayloop_internal.owner_summary(
      p_shop,
      p_branch,
      p_days
    );

  end if;

  return null;

end;
$$;

revoke all on function public.owner_summary(
  uuid, uuid, integer
)
from public, anon;

grant execute on function public.owner_summary(
  uuid, uuid, integer
)
to authenticated;

notify pgrst, 'reload schema';

commit;