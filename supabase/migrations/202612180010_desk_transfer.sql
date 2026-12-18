begin;

-- RECORD PREVIOUS AND NEW WORKERS

alter table public.desk_events

  add column from_worker uuid,

  add column to_worker uuid;


-- LOAD ELIGIBLE REPLACEMENT WORKERS

create function public.transfer_board()

returns setof jsonb

language sql
stable
security definer
set search_path = ''

as $$

  select d || jsonb_build_object(

    'moves',

    coalesce((

      select jsonb_object_agg(

        q.id,

        jsonb_build_object(

          'source', q.worker_id,

          'choices', (

            select jsonb_agg(

              jsonb_build_object(

                'id', t.worker_id,

                'name', t.name

              )

              order by t.name, t.worker_id

            )

            from public.service_team t

            where t.branch_id = q.branch_id

              and t.service_id = q.service_id

              and t.worker_id <> q.worker_id

              and t.status = 'Available'

          )

        )

      )

      from public.queue_tickets q

      where q.branch_id = (d->>'id')::uuid

        and q.ticket_day = (d->>'day')::date

        and q.status = 'waiting'

    ), '{}'::jsonb)

  )

  from public.branch_desk_live() as desks(d);

$$;


-- TRANSFER WAITING CUSTOMER

create function public.transfer_waiting(

  p_branch uuid,

  p_ticket uuid,

  p_from uuid,

  p_to uuid,

  p_agreed boolean

)

returns text

language plpgsql
security definer
set search_path = ''

as $$

declare

  t public.queue_tickets%rowtype;

  label text;

begin


  -- VERIFY STAFF PERMISSION

  perform 1

  from public.branch_roles

  where branch_id = p_branch

    and user_id = auth.uid()

    and role in (
      'manager',
      'receptionist'
    )

  for share;

  if not found then

    return 'denied';

  end if;


  -- VERIFY CUSTOMER AGREEMENT

  if p_agreed is not true then

    return 'consent';

  end if;


  -- VALIDATE REPLACEMENT WORKER

  if p_to is null or p_to = p_from then

    return 'invalid';

  end if;


  -- LOCK EXISTING TICKET

  select *
  into t

  from public.queue_tickets

  where id = p_ticket

    and branch_id = p_branch

    and worker_id = p_from

    and status = 'waiting'

  for update nowait;

  if not found then

    return 'changed';

  end if;


  -- LOCK WORKERS

  perform 1

  from public.workers

  where branch_id = p_branch

    and id in (p_from, p_to)

  order by id

  for update nowait;


  -- VERIFY TICKET DATE

  if t.ticket_day <> (

    clock_timestamp()
    at time zone 'Africa/Accra'

  )::date

  then

    return 'changed';

  end if;


  -- VERIFY SERVICE AND AVAILABILITY

  select

    concat_ws(

      ' · ',

      b.name,
      br.name,
      s.name,
      w.name

    )

  into label

  from public.service_team w

  join public.branches br
    on br.id = w.branch_id

  join public.businesses b
    on b.id = br.business_id

  join public.services s
    on s.id = w.service_id

  where w.worker_id = p_to

    and w.branch_id = p_branch

    and w.service_id = t.service_id

    and w.status = 'Available';

  if not found then

    return 'unavailable';

  end if;


  -- TRANSFER THE EXISTING TICKET

  update public.queue_tickets

  set worker_id = p_to,

      summary = label

  where id = t.id;

  if not found then

    return 'changed';

  end if;


  -- RECORD TRANSFER HISTORY

  insert into public.desk_events (

    branch_id,

    ticket_id,

    actor,

    action,

    from_worker,

    to_worker

  )

  values (

    p_branch,

    t.id,

    auth.uid(),

    'transfer',

    p_from,

    p_to

  );


  return 'ok';


exception

  when lock_not_available then

    return 'changed';

end;

$$;


-- FUNCTION PERMISSIONS

revoke all on function

  public.transfer_board(),

  public.transfer_waiting(
    uuid, uuid, uuid, uuid, boolean
  )

from public, anon, authenticated;


grant execute on function

  public.transfer_board(),

  public.transfer_waiting(
    uuid, uuid, uuid, uuid, boolean
  )

to authenticated;


-- RELOAD SUPABASE SCHEMA

notify pgrst, 'reload schema';

commit;


-- VERIFY INSTALLATION

select

  to_regprocedure(
    'public.transfer_board()'
  )::text as transfer_board,

  to_regprocedure(
    'public.transfer_waiting(uuid,uuid,uuid,uuid,boolean)'
  )::text as transfer_waiting,

  has_function_privilege(
    'authenticated',
    'public.transfer_waiting(uuid,uuid,uuid,uuid,boolean)',
    'execute'
  ) as can_run;