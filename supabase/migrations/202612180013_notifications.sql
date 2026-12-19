begin;

-- CUSTOMER NOTIFICATIONS

create table public.notifications (

  id bigint generated always as identity
    primary key,

  recipient uuid not null
    references auth.users(id)
    on delete cascade,

  title text not null,

  detail text not null,

  created_at timestamptz not null
    default clock_timestamp(),

  read_at timestamptz

);


-- PROTECT CUSTOMER NOTIFICATIONS

alter table public.notifications
enable row level security;

revoke all on public.notifications
from public, anon, authenticated;


-- IMPROVE NOTIFICATION PERFORMANCE

create index notices_by_user

on public.notifications(
  recipient,
  id desc
);


create index unread_by_user

on public.notifications(recipient)

where read_at is null;


-- GENERATE AUTOMATIC NOTIFICATIONS

create function public.visit_notice()

returns trigger

language plpgsql
security definer
set search_path = ''

as $$

declare

  heading text;

  label text;

  code text;

begin


  -- SKIP WALK-INS WITHOUT LINKED ACCOUNTS

  if new.customer_id is null then

    return new;

  end if;


  -- FORMAT TICKET NUMBER

  code := lpad(

    new.ticket_no::text,

    greatest(
      3,
      length(new.ticket_no::text)
    ),

    '0'

  );


  -- LIVE QUEUE NOTIFICATIONS

  if tg_table_name = 'queue_tickets' then

    label := concat_ws(

      ' · ',

      'A' || code,

      new.customer_name,

      new.summary

    );


    if tg_op = 'INSERT' then

      heading := 'Joined the queue';


    elsif new.status is distinct from old.status then

      heading := case new.status

        when 'called'
        then 'You have been called'

        when 'cancelled'
        then 'Ticket cancelled'

        when 'missed'
        then 'Ticket marked missed'

        when 'completed'
        then 'Service completed'

      end;


    elsif new.worker_id is distinct from old.worker_id then

      heading := 'Worker changed';

    end if;


  -- APPOINTMENT NOTIFICATIONS

  else

    label := concat_ws(

      ' · ',

      'B' || code,

      new.summary,

      to_char(

        new.starts_at at time zone 'Africa/Accra',

        'DD Mon YYYY HH24:MI'

      ) || ' Ghana time'

    );


    if tg_op = 'INSERT' then

      heading := 'Appointment confirmed';


    elsif new.status is distinct from old.status then

      heading := case new.status

        when 'cancelled'
        then 'Appointment cancelled'

        when 'completed'
        then 'Appointment completed'

        when 'no_show'
        then 'Appointment marked missed'

      end;


    elsif new.starts_at is distinct from old.starts_at then

      heading := 'Appointment rescheduled';

    end if;

  end if;


  -- SAVE THE NOTIFICATION

  if heading is not null then

    insert into public.notifications (

      recipient,

      title,

      detail

    )

    values (

      new.customer_id,

      heading,

      label

    );

  end if;

  return new;

end;

$$;


-- PROTECT TRIGGER FUNCTION

revoke all on function public.visit_notice()

from public, anon, authenticated;


-- MONITOR QUEUE CHANGES

create trigger notify_queue

after insert or update of status, worker_id

on public.queue_tickets

for each row

execute function public.visit_notice();


-- MONITOR APPOINTMENT CHANGES

create trigger notify_booking

after insert or update of status, starts_at

on public.appointments

for each row

execute function public.visit_notice();


-- LOAD PERSONAL NOTIFICATION INBOX

create function public.my_inbox(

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

begin


  -- VERIFY SIGNED-IN CUSTOMER

  if me is null then

    return null;

  end if;


  -- MARK INDIVIDUAL NOTIFICATION AS READ

  if p_read is not null then

    update public.notifications

    set read_at = now()

    where recipient = me

      and id = p_read

      and read_at is null;

  end if;


  -- RETURN UNREAD COUNT AND HISTORY

  return jsonb_build_object(

    'unread',

    (

      select count(*)

      from public.notifications

      where recipient = me

        and read_at is null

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
    'public.my_inbox(bigint,bigint)'
  )::text as function_name,

  has_function_privilege(
    'authenticated',
    'public.my_inbox(bigint,bigint)',
    'execute'
  ) as can_run;