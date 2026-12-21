begin;

set local lock_timeout = '5s';

set local search_path = pg_catalog;

-- BUSINESSES ELIGIBLE FOR PUBLIC DISCOVERY

create view dayloop_internal.visible_businesses
with (security_barrier = true)
as

select

  b.id,

  b.public_slug,

  b.name,

  b.category,

  b.description,

  b.bookings_open

from public.businesses b

where b.public_slug is not null

  and not exists (

    select 1

    from dayloop_internal.business_suspensions s

    where s.business_id = b.id

      and s.lifted_at is null

      and s.started_at <= statement_timestamp()

      and (
        s.ends_at is null
        or s.ends_at > statement_timestamp()
      )

  );

-- KEEP INTERNAL VIEW PRIVATE

revoke all
on dayloop_internal.visible_businesses
from public, anon, authenticated;

-- UPDATE EXISTING PUBLIC VIEWS

do $$
declare

  v text;

  src text;

  needle constant text :=
    'public.businesses b';

  replacement constant text :=
    'dayloop_internal.visible_businesses b';

begin

  foreach v in array array[
    'directory',
    'branch_menu',
    'open_services',
    'service_team'
  ]

  loop

    select pg_get_viewdef(c.oid, false)

    into src

    from pg_class c

    where c.oid = format(
      'public.%I',
      v
    )::regclass

      and c.relkind = 'v'

      and c.relowner = 'postgres'::regrole

      and c.reloptions = array[
        'security_barrier=true'
      ];

    -- VERIFY EXPECTED VIEW STRUCTURE

    if src is null

      or length(src) -
        length(replace(src, needle, ''))
        <> length(needle)

    then

      raise exception
        'Unexpected view definition for %', v;

    end if;

    -- PRESERVE EXISTING VIEW LOGIC

    execute format(

      'create or replace view public.%I
       with (security_barrier=true)
       as %s',

      v,

      replace(
        src,
        needle,
        replacement
      )

    );

  end loop;

  -- PROTECT BOOKING AVAILABILITY

  src := pg_get_functiondef(
    'public.schedule_slots(uuid,date,uuid,uuid)'::regprocedure
  );

  if length(src) -
    length(replace(src, needle, ''))
    <> length(needle)

  then

    raise exception
      'Unexpected schedule_slots definition';

  end if;

  execute replace(
    src,
    needle,
    replacement
  );

end;
$$;

-- PREVENT SUSPENDED BUSINESSES
-- FROM OPENING BRANCH QUEUES

create or replace function public.set_branch_queue(
  p_branch uuid,
  p_open boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin

  if p_open is null then
    return false;
  end if;

  update public.branches br

  set queue_open_date = case

    when p_open then
      (now() at time zone 'Africa/Accra')::date

    else null

  end

  from public.businesses b

  where br.id = p_branch

    and b.id = br.business_id

    and b.owner_id = auth.uid()

    and (
      not p_open

      or not dayloop_internal.business_suspended(
        b.id
      )
    );

  return found;

end;
$$;

commit;