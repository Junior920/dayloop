begin;

-- =====================================================
-- DAYLOOP EMPLOYEE INVITATION SYSTEM
-- =====================================================

-- 1. STORE PENDING EMPLOYEE INVITATIONS

create table public.worker_invites (

  worker_id uuid primary key
    references public.workers(id)
    on delete cascade,

  code uuid unique not null
    default gen_random_uuid(),

  issuer uuid not null
    references auth.users(id)
    on delete cascade,

  email text not null
    check (length(email) between 3 and 254),

  expires_at timestamptz not null
    default (now() + interval '48 hours')

);


-- 2. PROTECT INVITATION INFORMATION

alter table public.worker_invites
  enable row level security;

revoke all on public.worker_invites
  from public, anon, authenticated;


-- 3. CREATE OR REVOKE AN INVITATION

create function public.invite_worker(
  p_worker uuid,
  p_email text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$

declare

  ref uuid;

begin

  -- Verify business ownership.

  perform 1

  from public.workers w

  join public.branches br
    on br.id = w.branch_id

  join public.businesses b
    on b.id = br.business_id

  where w.id = p_worker
    and b.owner_id = auth.uid()

  for update of w;


  if not found then
    return null;
  end if;


  -- Revoke a pending invitation.

  if p_email is null then

    delete from public.worker_invites

    where worker_id = p_worker;

    return p_worker;

  end if;


  -- Prevent invalid or duplicate account linking.

  if position('@' in p_email) < 2

    or exists (

      select 1

      from public.branch_roles

      where worker_id = p_worker

    )

  then

    return null;

  end if;


  -- Create or replace the invitation.

  insert into public.worker_invites (
    worker_id,
    issuer,
    email
  )

  values (
    p_worker,
    auth.uid(),
    lower(trim(p_email))
  )

  on conflict (worker_id)

  do update set

    email = excluded.email,

    code = excluded.code,

    issuer = excluded.issuer,

    expires_at = excluded.expires_at

  returning code into ref;


  return ref;

end;
$$;


-- 4. PREVIEW OR ACCEPT AN EMPLOYEE INVITATION

create function public.respond_worker(
  p_code uuid,
  p_accept boolean
)
returns text
language plpgsql
security definer
set search_path = ''
as $$

declare

  job record;

begin

  -- Verify the invitation and employee identity.

  select

    w.id,

    w.branch_id,

    w.name,

    br.name as place,

    b.name as shop

  into job

  from public.worker_invites i

  join public.workers w
    on w.id = i.worker_id

  join public.branches br
    on br.id = w.branch_id

  join public.businesses b
    on b.id = br.business_id

  join auth.users u
    on u.id = auth.uid()

  where i.code = p_code

    and i.issuer = b.owner_id

    and u.id <> b.owner_id

    and u.email_confirmed_at is not null

    and lower(u.email) = i.email

    and i.expires_at > clock_timestamp()

  for update of w;


  if not found then
    return null;
  end if;


  -- Show invitation details before acceptance.

  if p_accept is not true then

    return concat_ws(
      ' / ',
      job.shop,
      job.place,
      job.name
    );

  end if;


  -- Consume the invitation.

  delete from public.worker_invites

  where code = p_code

    and expires_at > clock_timestamp();


  if not found then
    return null;
  end if;


  -- Connect the employee's Dayloop account.

  insert into public.branch_roles (
    branch_id,
    user_id,
    role,
    worker_id
  )

  values (
    job.branch_id,
    auth.uid(),
    'worker',
    job.id
  );


  return 'joined';


exception

  when unique_violation then
    return null;

end;
$$;


-- 5. REMOVE OUTSTANDING INVITATIONS
-- WHEN A WORKER ACCOUNT IS CONNECTED

create function public.clear_worker_invite()

returns trigger

language plpgsql

security definer

set search_path = ''

as $$

begin

  delete from public.worker_invites

  where worker_id = new.worker_id;

  return new;

end;
$$;


create trigger clear_worker_invite

after insert on public.branch_roles

for each row

when (new.worker_id is not null)

execute function public.clear_worker_invite();


-- 6. PROTECT INVITATION FUNCTIONS

revoke all on function

  public.invite_worker(uuid, text),

  public.respond_worker(uuid, boolean)

from public, anon, authenticated;


grant execute on function

  public.invite_worker(uuid, text),

  public.respond_worker(uuid, boolean)

to authenticated;


commit;