begin;

-- ADD QUEUE PROGRESS INFORMATION

alter table public.notifications

  add column progress_ticket uuid,

  add column progress_worker uuid,

  add column progress_day date;


-- PREVENT DUPLICATE PROGRESS ALERTS

create unique index one_progress_per_ticket

on public.notifications(progress_ticket)

where progress_ticket is not null;


-- IMPROVE NOTIFICATION LOOKUPS

create index progress_by_worker

on public.notifications(
  progress_worker,
  progress_day
)

where progress_ticket is not null;


-- IMPROVE ACTIVE QUEUE LOOKUPS

create index active_queue_order

on public.queue_tickets(
  worker_id,
  ticket_day,
  ticket_no
)

where status in (
  'waiting',
  'called',
  'serving'
);


-- AUTOMATIC QUEUE PROGRESS ALERTS

create function public.queue_alerts()

returns trigger

language plpgsql
security definer
set search_path = ''

as $$

declare

  d date := (

    clock_timestamp()
    at time zone 'Africa/Accra'

  )::date;

  prior uuid;

  w uuid;

begin


  -- ONLY PROCESS TODAY'S TICKETS

  if new.ticket_day <> d then

    return null;

  end if;


  -- IDENTIFY PREVIOUS WORKER

  if tg_op = 'UPDATE' then

    prior := old.worker_id;

    if prior = new.worker_id

      and old.status = new.status

    then

      return null;

    end if;

  end if;


  -- RECALCULATE AFFECTED WORKER QUEUES

  for w in

    select distinct id

    from unnest(

      array[prior, new.worker_id]

    ) x(id)

    where id is not null

    order by id

  loop


    -- PROTECT SIMULTANEOUS QUEUE UPDATES

    perform pg_advisory_xact_lock(

      hashtextextended(
        w::text,
        719
      )

    );


    -- CALCULATE CURRENT QUEUE POSITIONS

    with ranked as (

      select

        q.*,

        row_number() over (

          order by q.ticket_no

        ) - 1 as ahead,


        count(*) filter (

          where status = 'waiting'

        )

        over (

          order by q.ticket_no

        ) as waiting_rank


      from public.queue_tickets q

      where q.worker_id = w

        and q.ticket_day = d

        and q.status in (

          'waiting',

          'called',

          'serving'

        )

    ),


    -- DETERMINE REQUIRED NOTIFICATIONS

    wanted as (

      select

        id,

        customer_id,


        case

          when waiting_rank = 1

          then 'You’re next to be called'

          else 'Two customers ahead'

        end as heading,


        concat_ws(

          ' · ',

          'A' || lpad(

            ticket_no::text,

            greatest(
              3,
              length(ticket_no::text)
            ),

            '0'

          ),

          customer_name,

          summary,


          case

            when waiting_rank = 1

            then 'Please wait for your call.'

            else 'Please get ready.'

          end

        ) as label


      from ranked

      where status = 'waiting'

        and customer_id is not null

        and (

          waiting_rank = 1

          or ahead = 2

        )

    ),


    -- REMOVE OUTDATED PROGRESS ALERTS

    removed as (

      delete from public.notifications n

      where n.progress_worker = w

        and n.progress_day = d

        and n.progress_ticket is not null

        and not exists (

          select 1

          from wanted a

          where a.id = n.progress_ticket

        )

    )


    -- CREATE OR UPDATE THE CURRENT ALERT

    insert into public.notifications as n (

      recipient,

      title,

      detail,

      progress_ticket,

      progress_worker,

      progress_day

    )

    select

      customer_id,

      heading,

      label,

      id,

      w,

      d

    from wanted


    on conflict (progress_ticket)

    where progress_ticket is not null


    do update set

      id = default,

      title = excluded.title,

      detail = excluded.detail,

      progress_worker = excluded.progress_worker,

      read_at = null,

      created_at = clock_timestamp()


    where n.title is distinct from excluded.title

      or n.progress_worker is distinct from
        excluded.progress_worker;


  end loop;


  return null;

end;

$$;


-- PROTECT AUTOMATIC ALERT FUNCTION

revoke all on function public.queue_alerts()

from public, anon, authenticated;


-- REFRESH ALERTS AFTER QUEUE CHANGES

create constraint trigger refresh_queue_alerts

after insert or update

on public.queue_tickets

deferrable initially deferred

for each row

execute function public.queue_alerts();


-- UPDATE CUSTOMER INBOX

create or replace function public.my_inbox(

  p_before bigint default null,

  p_read bigint default null

)

returns jsonb

language plpgsql
security definer
set search_path = ''

as $$

declare

  me uuid := auth.uid();

  d date := (

    now() at time zone 'Africa/Accra'

  )::date;

begin


  -- VERIFY SIGNED-IN CUSTOMER

  if me is null then

    return null;

  end if;


  -- MARK NOTIFICATION AS READ

  if p_read is not null then

    update public.notifications

    set read_at = now()

    where recipient = me

      and id = p_read

      and read_at is null;

  end if;


  -- RETURN NOTIFICATION INBOX

  return jsonb_build_object(

    'unread',

    (

      select count(*)

      from public.notifications

      where recipient = me

        and read_at is null

        and (

          progress_day is null

          or progress_day = d

        )

    ),


    'items',

    coalesce((

      select jsonb_agg(

        to_jsonb(n)

        order by n.id::bigint desc

      )

      from (

        select

          a.id::text as id,

          a.title,

          a.detail,

          a.read_at is null as unread,


          to_char(

            a.created_at at time zone 'Africa/Accra',

            'DD Mon YYYY · HH24:MI'

          ) as stamp


        from public.notifications a

        where a.recipient = me

          and (

            a.progress_day is null

            or a.progress_day = d

          )

          and (

            p_before is null

            or a.id < p_before

          )

        order by a.id desc

        limit 11

      ) n

    ), '[]'::jsonb)

  );

end;

$$;


-- FUNCTION PERMISSIONS

revoke all on function

  public.my_inbox(bigint, bigint)

from public, anon, authenticated;


grant execute on function

  public.my_inbox(bigint, bigint)

to authenticated;


-- RELOAD SUPABASE SCHEMA

notify pgrst, 'reload schema';

commit;


-- VERIFY INSTALLATION

select

  to_regprocedure(
    'public.queue_alerts()'
  )::text as alert_function,

  exists (

    select 1

    from pg_trigger

    where tgname = 'refresh_queue_alerts'

      and tgrelid =
        'public.queue_tickets'::regclass

      and not tgisinternal

  ) as trigger_exists,

  has_function_privilege(

    'authenticated',

    'public.my_inbox(bigint,bigint)',

    'execute'

  ) as inbox_access;