begin;

-- =====================================================
-- DAYLOOP BUSINESS ROLES AND EMPLOYEE ACCOUNT LINKING
-- =====================================================

-- 1. BRANCH ROLE MANAGEMENT

create table public.branch_roles (

  branch_id uuid not null
    references public.branches(id),

  user_id uuid not null
    references auth.users(id)
    on delete cascade,

  role text not null
    check (
      role in (
        'manager',
        'receptionist',
        'worker'
      )
    ),

  worker_id uuid unique,

  created_at timestamptz not null default now(),

  primary key (
    branch_id,
    user_id,
    role
  ),

  foreign key (
    worker_id,
    branch_id
  )
  references public.workers (
    id,
    branch_id
  ),

  check (
    (role = 'worker') = (worker_id is not null)
  )

);


-- 2. PROTECT EMPLOYEE ACCOUNT INFORMATION

alter table public.branch_roles
  enable row level security;

revoke all on public.branch_roles
  from public, anon, authenticated;

grant select on public.branch_roles
  to authenticated;


-- USERS CAN ONLY READ THEIR OWN ROLE ASSIGNMENTS

create policy own_roles
on public.branch_roles
for select
to authenticated
using (
  user_id = (select auth.uid())
);


-- 3. ALLOW OWNERS TO LINK THEIR OWN WORKER PROFILE

create function public.owner_worker(
  p_worker uuid,
  p_link boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$

declare

  branch uuid;

  me uuid := auth.uid();

begin

  -- Verify ownership of the selected business.

  select w.branch_id into branch

  from public.workers w

  join public.branches br
    on br.id = w.branch_id

  join public.businesses b
    on b.id = br.business_id

  where w.id = p_worker
    and b.owner_id = me

  for update of w, b;


  if not found or p_link is null then
    return false;
  end if;


  -- Link the owner's account.

  if p_link then

    insert into public.branch_roles (
      branch_id,
      user_id,
      role,
      worker_id
    )

    values (
      branch,
      me,
      'worker',
      p_worker
    )

    on conflict do nothing;


  -- Unlink the owner's account.

  else

    delete from public.branch_roles

    where branch_id = branch
      and user_id = me
      and role = 'worker'
      and worker_id = p_worker;

  end if;

  return found;

end;
$$;


-- 4. PROTECT ACCOUNT LINKING

revoke all on function public.owner_worker(
  uuid,
  boolean
)
from public, anon, authenticated;

grant execute on function public.owner_worker(
  uuid,
  boolean
)
to authenticated;

commit;