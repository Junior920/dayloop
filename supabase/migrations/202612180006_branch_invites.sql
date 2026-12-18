begin;

-- BRANCH STAFF INVITATIONS

create table public.branch_invites (
  id uuid primary key default gen_random_uuid(),

  branch_id uuid not null
    references public.branches(id)
    on delete cascade,

  issuer uuid not null
    references auth.users(id)
    on delete cascade,

  email text not null,

  role text not null check (
    role in ('manager', 'receptionist')
  ),

  expires_at timestamptz not null
    default now() + interval '48 hours',

  unique(branch_id, email, role)
);

alter table public.branch_invites
enable row level security;

revoke all on public.branch_invites
from public, anon, authenticated;


-- LOAD STAFF AND PENDING INVITATIONS

create function public.staff_list(p_shop uuid)
returns table (
  id uuid,
  branch_id uuid,
  branch text,
  shop text,
  job text,
  email text,
  pending boolean
)
language sql
stable
security definer
set search_path = ''
as $$

  select
    i.id,
    br.id,
    br.name::text,
    b.name::text,
    i.role,
    i.email,
    true

  from public.branch_invites i

  join public.branches br
    on br.id = i.branch_id

  join public.businesses b
    on b.id = br.business_id
    and b.owner_id = i.issuer

  join auth.users u
    on u.id = auth.uid()

  where i.expires_at > now()
    and (
      (
        b.id = p_shop
        and b.owner_id = u.id
      )
      or
      (
        p_shop is null
        and lower(u.email) = i.email
        and u.email_confirmed_at is not null
      )
    )

  union all

  select
    r.user_id,
    br.id,
    br.name::text,
    b.name::text,
    r.role,
    u.email::text,
    false

  from public.branch_roles r

  join public.branches br
    on br.id = r.branch_id

  join public.businesses b
    on b.id = br.business_id

  join auth.users u
    on u.id = r.user_id

  where r.role in ('manager', 'receptionist')
    and (
      (
        b.id = p_shop
        and b.owner_id = auth.uid()
      )
      or
      (
        p_shop is null
        and r.user_id = auth.uid()
      )
    );

$$;


-- MANAGE STAFF INVITATIONS AND ROLES

create function public.staff_change(
  p_action text,
  p_branch uuid,
  p_job text,
  p_email text,
  p_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare

  me uuid := auth.uid();

  addr text := lower(trim(p_email));

  inv public.branch_invites%rowtype;

begin

  if me is null then
    return false;
  end if;


  -- ACCEPT OR DECLINE AN INVITATION

  if p_action in ('accept', 'decline') then

    select i.*
    into inv

    from public.branch_invites i

    join public.branches br
      on br.id = i.branch_id

    join public.businesses b
      on b.id = br.business_id
      and b.owner_id = i.issuer

    join auth.users u
      on u.id = me

    where i.id = p_id
      and u.email_confirmed_at is not null
      and lower(u.email) = i.email
      and me <> b.owner_id

    for update of i;

    if not found
      or inv.expires_at <= clock_timestamp()
    then
      return false;
    end if;

    delete from public.branch_invites
    where id = inv.id;

    if p_action = 'accept' then

      insert into public.branch_roles (
        branch_id,
        user_id,
        role
      )
      values (
        inv.branch_id,
        me,
        inv.role
      )
      on conflict do nothing;

    end if;

    return true;

  end if;


  -- VERIFY BUSINESS OWNERSHIP

  perform 1

  from public.branches br

  join public.businesses b
    on b.id = br.business_id

  where br.id = p_branch
    and b.owner_id = me

  for update of br;

  if not found
    or p_job is null
    or p_job not in ('manager', 'receptionist')
  then
    return false;
  end if;


  -- CREATE OR RENEW INVITATION

  if p_action = 'invite' then

    if addr is null
      or length(addr) > 254
      or addr !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'

      or exists (
        select 1
        from auth.users u
        where lower(u.email) = addr
          and (
            u.id = me
            or exists (
              select 1
              from public.branch_roles r
              where r.user_id = u.id
                and r.branch_id = p_branch
                and r.role = p_job
            )
          )
      )

    then
      return false;
    end if;

    insert into public.branch_invites (
      branch_id,
      issuer,
      email,
      role
    )
    values (
      p_branch,
      me,
      addr,
      p_job
    )

    on conflict (branch_id, email, role)
    do update set
      id = excluded.id,
      issuer = me,
      expires_at = excluded.expires_at;


  -- CANCEL PENDING INVITATION

  elsif p_action = 'cancel' then

    delete from public.branch_invites

    where id = p_id
      and branch_id = p_branch
      and role = p_job;


  -- REMOVE EXISTING STAFF ROLE

  elsif p_action = 'remove' then

    delete from public.branch_roles

    where user_id = p_id
      and branch_id = p_branch
      and role = p_job;

  else

    return false;

  end if;

  return found;

end;
$$;


-- FUNCTION PERMISSIONS

revoke all on function
  public.staff_list(uuid),
  public.staff_change(text, uuid, text, text, uuid)
from public, anon, authenticated;

grant execute on function
  public.staff_list(uuid),
  public.staff_change(text, uuid, text, text, uuid)
to authenticated;


-- RELOAD SUPABASE SCHEMA

notify pgrst, 'reload schema';

commit;


-- VERIFY INSTALLATION

select

  to_regprocedure(
    'public.staff_list(uuid)'
  )::text as staff_list,

  to_regprocedure(
    'public.staff_change(text,uuid,text,text,uuid)'
  )::text as staff_change,

  has_function_privilege(
    'authenticated',
    'public.staff_change(text,uuid,text,text,uuid)',
    'execute'
  ) as can_run;