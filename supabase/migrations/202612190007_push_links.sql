begin;

alter table public.notifications
add column visit_target uuid;

-- CONNECT NOTIFICATIONS TO INDIVIDUAL VISITS

create or replace function public.visit_notice()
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

  if new.customer_id is null then
    return new;
  end if;

  code := lpad(
    new.ticket_no::text,
    greatest(3,length(new.ticket_no::text)),
    '0'
  );

  -- LIVE QUEUE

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
        when 'called' then 'You have been called'
        when 'cancelled' then 'Ticket cancelled'
        when 'missed' then 'Ticket marked missed'
        when 'completed' then 'Service completed'
      end;

    elsif new.worker_id is distinct from old.worker_id then

      heading := 'Worker changed';

    end if;

  -- APPOINTMENTS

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
        when 'cancelled' then 'Appointment cancelled'
        when 'completed' then 'Appointment completed'
        when 'no_show' then 'Appointment marked missed'
      end;

    elsif new.starts_at is distinct from old.starts_at then

      heading := 'Appointment rescheduled';

    end if;

  end if;

  if heading is not null then

    insert into public.notifications (
      recipient,
      title,
      detail,
      visit_target
    )
    values (
      new.customer_id,
      heading,
      label,
      new.id
    );

  end if;

  return new;

end;
$$;

-- PREPARE PERSONALISED PUSH NOTIFICATIONS

create function public.claim_push_links()

returns table (
  device uuid,
  url text,
  notice text,
  p256dh text,
  auth_key text,
  heading text,
  code text,
  target uuid
)

language sql
security definer
set search_path = ''

as $$

  select
    c.device,
    c.url,
    c.notice,
    d.p256dh,
    d.auth_key,

    case
      when coalesce(
        n.progress_ticket,
        n.reminder_for,
        n.visit_target
      ) is not null
      then n.title
    end,

    substring(
      n.detail from '^[AB][0-9]{3,10}'
    ),

    coalesce(
      n.progress_ticket,
      n.reminder_for,
      n.visit_target
    )

  from public.claim_push() c

  join public.push_devices d
    on d.device_id = c.device

  join public.notifications n
    on n.id = c.notice::bigint
    and n.recipient = d.owner_id;

$$;

revoke all on function public.claim_push_links()
from public, anon, authenticated;

grant execute on function public.claim_push_links()
to service_role;

notify pgrst, 'reload schema';

commit;