begin;

alter table public.push_devices

  add column device_id uuid
    not null default gen_random_uuid() unique,

  add column sent_through bigint
    not null default 0,

  add column retry_at timestamptz
    not null default now();

-- FIND DEVICES WITH NEW NOTIFICATIONS

create function public.claim_push()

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

    cross join lateral (

      select a.id

      from public.notifications a

      where a.recipient = d.owner_id
        and a.id > d.sent_through
        and a.read_at is null
        and a.dismissed_id is distinct from a.id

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

-- RESTRICT DELIVERY TO THE SERVER

revoke all on function public.claim_push()
from public, anon, authenticated;

grant execute on function public.claim_push()
to service_role;

grant select, update, delete
on public.push_devices
to service_role;

notify pgrst, 'reload schema';

commit;