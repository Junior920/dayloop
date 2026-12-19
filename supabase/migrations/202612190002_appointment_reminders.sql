begin;

-- ENABLE AUTOMATIC DATABASE SCHEDULING

create extension if not exists pg_cron
with schema pg_catalog;


-- ADD APPOINTMENT REMINDER INFORMATION

alter table public.notifications

  add column reminder_for uuid
    references public.appointments(id)
    on delete cascade,

  add column reminder_minutes integer;


-- PREVENT DUPLICATE REMINDERS

create unique index one_visit_reminder

on public.notifications(reminder_for)

where reminder_for is not null;


-- IMPROVE APPOINTMENT LOOKUPS

create index upcoming_unchecked_visits

on public.appointments(starts_at)

where status = 'confirmed'

  and checked_in_at is null;


-- REMOVE OUTDATED REMINDERS

create function public.clear_visit_reminder()

returns trigger

language plpgsql
security definer
set search_path = ''

as $$

begin

  delete from public.notifications

  where reminder_for = new.id;

  return new;

end;

$$;


revoke all on function

  public.clear_visit_reminder()

from public, anon, authenticated;


-- MONITOR APPOINTMENT CHANGES

create trigger reset_visit_reminder

after update on public.appointments

for each row

when (

  new.starts_at is distinct from old.starts_at

  or new.status is distinct from old.status

  or new.checked_in_at is distinct from old.checked_in_at

  or new.customer_id is distinct from old.customer_id

  or new.worker_id is distinct from old.worker_id

)

execute function public.clear_visit_reminder();


-- GENERATE AUTOMATIC APPOINTMENT REMINDERS

create function public.refresh_visit_reminders()

returns void

language plpgsql
security invoker
set search_path = ''

as $$

begin


  -- REMOVE REMINDERS FOR APPOINTMENTS
  -- WHOSE START TIME HAS ARRIVED

  delete from public.notifications n

  using public.appointments a

  where n.reminder_for = a.id

    and a.starts_at <= now();


  -- IDENTIFY UPCOMING APPOINTMENTS

  with due as (

    select

      a.*,

      case

        when a.starts_at <=
          now() + interval '15 minutes'

        then 15


        when a.starts_at <=
          now() + interval '1 hour'

        then 60


        else 1440

      end as stage


    from public.appointments a

    where a.status = 'confirmed'

      and a.checked_in_at is null

      and a.starts_at > now()

      and a.starts_at <=
        now() + interval '24 hours'

    for update of a skip locked

  )


  -- CREATE CUSTOMER REMINDERS

  insert into public.notifications as n (

    recipient,

    title,

    detail,

    reminder_for,

    reminder_minutes

  )


  select

    d.customer_id,


    -- NOTIFICATION TITLE

    case d.stage

      when 15 then

        'Check-in is open'

      when 60 then

        'Appointment within the next hour'

      else

        'Appointment within 24 hours'

    end,


    -- NOTIFICATION DETAILS

    concat_ws(

      ' · ',

      'B' || lpad(

        d.ticket_no::text,

        greatest(
          3,
          length(d.ticket_no::text)
        ),

        '0'

      ),

      d.customer_name,

      d.summary,

      to_char(

        d.starts_at at time zone 'Africa/Accra',

        'DD Mon YYYY HH24:MI'

      ) || ' Ghana time',


      case

        when d.stage = 15 then

          'Open My bookings to check in when you arrive.'

      end

    ),


    d.id,

    d.stage


  from due d


  -- DO NOT REPEAT THE SAME REMINDER

  where not exists (

    select 1

    from public.notifications x

    where x.reminder_for = d.id

      and x.reminder_minutes = d.stage

  )


  -- REPLACE THE PREVIOUS REMINDER

  on conflict (reminder_for)

  where reminder_for is not null

  do update set

    id = default,

    title = excluded.title,

    detail = excluded.detail,

    recipient = excluded.recipient,

    reminder_minutes = excluded.reminder_minutes,

    created_at = clock_timestamp(),

    read_at = null

  where n.reminder_minutes is distinct from
    excluded.reminder_minutes;


end;

$$;


-- PREVENT CUSTOMERS FROM RUNNING
-- THE BACKGROUND TASK DIRECTLY

revoke all on function

  public.refresh_visit_reminders()

from public, anon, authenticated;


-- SCHEDULE AUTOMATIC CHECKS EVERY MINUTE

select cron.schedule(

  'dayloop-appointment-reminders',

  '* * * * *',

  'select public.refresh_visit_reminders();'

);

commit;


-- VERIFY SCHEDULER INSTALLATION

select

  jobid,

  jobname,

  schedule,

  active

from cron.job

where jobname = 'dayloop-appointment-reminders';