begin;

create table public.alert_settings (
  account uuid primary key
    references auth.users(id)
    on delete cascade,

  progress_from timestamptz,
  reminders_from timestamptz
);

alter table public.alert_settings
enable row level security;

revoke all on public.alert_settings
from public, anon, authenticated;

-- CUSTOMER NOTIFICATION PREFERENCES

create function public.alert_options(
  progress boolean default null,
  reminders boolean default null
)

returns jsonb
language plpgsql
security definer
set search_path = ''

as $$
declare
  me uuid := auth.uid();

begin

  if me is null then
    return null;
  end if;

  if progress is not null
    and reminders is not null
  then

    insert into public.alert_settings as s
    values (
      me,

      case
        when progress then '-infinity'::timestamptz
      end,

      case
        when reminders then '-infinity'::timestamptz
      end
    )

    on conflict (account)
    do update set

      progress_from = case
        when progress
        then coalesce(s.progress_from, now())
      end,

      reminders_from = case
        when reminders
        then coalesce(s.reminders_from, now())
      end;

  end if;

  return coalesce((
    select jsonb_build_object(
      'progress', progress_from is not null,
      'reminders', reminders_from is not null
    )
    from public.alert_settings
    where account = me
  ), '{"progress":true,"reminders":true}'::jsonb);

end;
$$;

revoke all on function
public.alert_options(boolean,boolean)
from public, anon;

grant execute on function
public.alert_options(boolean,boolean)
to authenticated;

-- APPLY PREFERENCES TO PUSH DELIVERY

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

      select a.id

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

      order by a.id desc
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