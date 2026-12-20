begin;

create or replace function public.claim_push()

returns table (
  device uuid,
  url text,
  notice text
)

language sql
security definer
set search_path = ''

as $$

  with batch as (

    select
      d.device_id,
      n.id

    from public.push_devices d

    left join public.alert_settings s
      on s.account = d.owner_id

    cross join lateral (

      select max(a.id) as id

      from public.notifications a

      where a.recipient = d.owner_id
        and a.id > d.sent_through

        and (
          s.account is null
          or a.progress_ticket is null
          or a.created_at >= s.progress_from
        )

        and (
          s.account is null
          or a.reminder_for is null
          or a.created_at >= s.reminders_from
        )

        and a.read_at is null

        and a.dismissed_id
          is distinct from a.id

        and a.created_at >= greatest(
          d.updated_at,
          now() - interval '5 minutes'
        )

        and (
          a.progress_day is null
          or a.progress_day =
            (now() at time zone 'Africa/Accra')::date
        )

      -- GROUP UPDATES BY INDIVIDUAL VISIT

      group by

        coalesce(
          a.progress_ticket,
          a.reminder_for,
          a.visit_target
        )::text,

        case
          when coalesce(
            a.progress_ticket,
            a.reminder_for,
            a.visit_target
          ) is null
          then a.id
        end

      order by max(a.id) asc

      limit 1

    ) n

    where d.retry_at <= now()

    order by d.retry_at

    limit 5

    for update of d skip locked

  )

  update public.push_devices p

  set retry_at = now() + interval '1 minute'

  from batch b

  where p.device_id = b.device_id

  returning
    p.device_id,
    p.endpoint,
    b.id::text;

$$;

revoke all on function public.claim_push()
from public, anon, authenticated;

grant execute on function public.claim_push()
to service_role;

notify pgrst, 'reload schema';

commit;