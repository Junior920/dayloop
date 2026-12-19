begin;

create table public.push_devices (
  endpoint text primary key
    check (length(endpoint) <= 2048),

  owner_id uuid not null
    references auth.users(id)
    on delete cascade,

  p256dh text not null,
  auth_key text not null,

  updated_at timestamptz not null default now()
);

create index push_devices_owner
on public.push_devices(owner_id);

alter table public.push_devices
enable row level security;

revoke all on public.push_devices
from public, anon, authenticated;

-- DEVICE REGISTRATION AND MANAGEMENT

create function public.push_device(
  op text,
  sub jsonb
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  ep text := sub->>'endpoint';
  k text := sub#>>'{keys,p256dh}';
  a text := sub#>>'{keys,auth}';

begin

  if me is null or ep is null then
    return 'invalid';
  end if;

  -- CHECK DEVICE STATUS

  if op = 'status' then
    if exists (
      select 1
      from public.push_devices
      where endpoint = ep
        and owner_id = me
    ) then
      return 'on';
    end if;

    return 'off';
  end if;

  -- DISABLE NOTIFICATIONS

  if op = 'disable' then
    delete from public.push_devices
    where endpoint = ep
      and owner_id = me;

    return 'off';
  end if;

  -- VALIDATE SUBSCRIPTION

  if op is distinct from 'enable'

    or ep !~ '^https://(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|web[.]push[.]apple[.]com)/[A-Za-z0-9_:/=-]+$'

    or coalesce(k,'') !~ '^[A-Za-z0-9_-]{87}$'

    or coalesce(a,'') !~ '^[A-Za-z0-9_-]{22}$'

  then
    return 'invalid';
  end if;

  -- REGISTER DEVICE

  insert into public.push_devices as d (
    endpoint,
    owner_id,
    p256dh,
    auth_key
  )
  values (
    ep,
    me,
    k,
    a
  )

  on conflict (endpoint)
  do update set
    p256dh = k,
    auth_key = a,
    updated_at = now()

  where d.owner_id = me;

  if not found then
    return 'linked';
  end if;

  return 'on';

end;
$$;

revoke all on function
public.push_device(text,jsonb)
from public, anon;

grant execute on function
public.push_device(text,jsonb)
to authenticated;

notify pgrst,'reload schema';

commit;