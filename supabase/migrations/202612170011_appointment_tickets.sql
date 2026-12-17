begin;

-- APPOINTMENT TICKET DETAILS

alter table public.appointments
  add column ticket_day date generated always as
    ((starts_at at time zone 'Africa/Accra')::date) stored,
  add column ticket_no integer;


-- DAILY TICKET NUMBER COUNTERS

create table public.appointment_counters (
  branch_id uuid references public.branches(id)
    on delete cascade,
  ticket_day date,
  last_no integer not null check (last_no > 0),
  primary key (branch_id, ticket_day)
);

alter table public.appointment_counters
  enable row level security;

revoke all on public.appointment_counters
  from public, anon, authenticated;


-- ASSIGN NUMBERS TO EXISTING APPOINTMENTS

with numbered as (
  select
    id,
    row_number() over (
      partition by branch_id, ticket_day
      order by created_at, id
    ) as n
  from public.appointments
)

update public.appointments a
set ticket_no = numbered.n
from numbered
where a.id = numbered.id;


-- INITIALISE EXISTING DAILY COUNTERS

insert into public.appointment_counters (
  branch_id,
  ticket_day,
  last_no
)
select
  branch_id,
  ticket_day,
  max(ticket_no)
from public.appointments
group by branch_id, ticket_day;


-- PREVENT DUPLICATE TICKET NUMBERS

alter table public.appointments
  alter column ticket_no set not null,
  add check (ticket_no > 0),
  add unique (branch_id, ticket_day, ticket_no);


-- AUTOMATIC APPOINTMENT TICKET GENERATION

create function public.assign_appointment_ticket()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  visit_day date :=
    (new.starts_at at time zone 'Africa/Accra')::date;

begin

  -- Keep the existing number for same-day changes.

  if tg_op = 'UPDATE' then
    if old.branch_id = new.branch_id
      and old.ticket_day = visit_day then

      new.ticket_no := old.ticket_no;

      return new;
    end if;
  end if;


  -- Generate the next number for this branch and date.

  insert into public.appointment_counters as c (
    branch_id,
    ticket_day,
    last_no
  )
  values (
    new.branch_id,
    visit_day,
    1
  )

  on conflict (branch_id, ticket_day)
  do update
    set last_no = c.last_no + 1

  returning last_no into new.ticket_no;

  return new;

end;
$$;


-- PROTECT THE INTERNAL FUNCTION

revoke all on function public.assign_appointment_ticket()
  from public, anon, authenticated;


-- AUTOMATICALLY GENERATE TICKETS

create trigger appointment_ticket
before insert or update of
  starts_at,
  branch_id,
  ticket_no
on public.appointments
for each row
execute function public.assign_appointment_ticket();

commit;