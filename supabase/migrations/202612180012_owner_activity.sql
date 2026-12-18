begin;

-- IMPROVE ACTIVITY HISTORY PERFORMANCE

create index desk_history_idx

on public.desk_events(
  branch_id,
  created_at desc,
  id desc
);


create index mode_history_idx

on public.manager_mode_events(
  branch_id,
  created_at desc,
  id desc
);


-- BUSINESS OWNER ACTIVITY HISTORY

create function public.owner_activity(

  p_shop uuid,

  p_branch uuid default null,

  p_before timestamptz default null,

  p_id uuid default null

)

returns table (

  id uuid,

  stamp timestamptz,

  local_time text,

  place text,

  staff text,

  kind text,

  ticket integer,

  previous text,

  current_value text

)

language sql
stable
security definer
set search_path = ''

as $$


  -- VERIFY BUSINESS OWNERSHIP

  with owned as (

    select

      br.id,

      br.name

    from public.branches br

    join public.businesses b
      on b.id = br.business_id

    where b.id = p_shop

      and b.owner_id = auth.uid()

      and (

        p_branch is null

        or br.id = p_branch

      )

  ),


  -- COMBINE STAFF ACTIVITY RECORDS

  events as (


    -- QUEUE AND TRANSFER ACTIVITY

    select

      e.id,

      e.created_at,

      br.name as place,

      e.actor,

      e.action as kind,

      q.ticket_no as ticket,

      f.name::text as previous,

      t.name::text as current_value

    from owned br

    join public.desk_events e
      on e.branch_id = br.id

    left join public.queue_tickets q
      on q.id = e.ticket_id
      and q.branch_id = br.id

    left join public.workers f
      on f.id = e.from_worker
      and f.branch_id = br.id

    left join public.workers t
      on t.id = e.to_worker
      and t.branch_id = br.id


    union all


    -- STAFF AVAILABILITY ACTIVITY

    select

      m.id,

      m.created_at,

      br.name,

      m.actor,

      'mode',

      null,

      coalesce(
        w.name,
        'Former worker'
      ) || ' · ' || m.old_mode,

      m.new_mode

    from owned br

    join public.manager_mode_events m
      on m.branch_id = br.id

    left join public.workers w
      on w.id = m.worker_id
      and w.branch_id = br.id

  )


  -- RETURN ACTIVITY HISTORY

  select

    e.id,

    e.created_at,

    to_char(

      e.created_at at time zone 'Africa/Accra',

      'DD Mon YYYY · HH24:MI:SS'

    ),

    e.place::text,

    coalesce(
      u.email::text,
      'Former account'
    ),

    e.kind,

    e.ticket,

    e.previous,

    e.current_value

  from events e

  left join auth.users u
    on u.id = e.actor

  where p_before is null

    or (

      e.created_at,
      e.id

    ) < (

      p_before,
      p_id

    )

  order by

    e.created_at desc,

    e.id desc

  limit 21;

$$;


-- FUNCTION PERMISSIONS

revoke all on function

  public.owner_activity(
    uuid,
    uuid,
    timestamptz,
    uuid
  )

from public, anon, authenticated;


grant execute on function

  public.owner_activity(
    uuid,
    uuid,
    timestamptz,
    uuid
  )

to authenticated;


-- RELOAD SUPABASE SCHEMA

notify pgrst, 'reload schema';

commit;


-- VERIFY INSTALLATION

select

  to_regprocedure(
    'public.owner_activity(uuid,uuid,timestamptz,uuid)'
  )::text as function_name,

  has_function_privilege(
    'authenticated',
    'public.owner_activity(uuid,uuid,timestamptz,uuid)',
    'execute'
  ) as can_run;