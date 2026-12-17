begin;

alter table public.appointments
  add column customer_name text,
  add column customer_phone text;

-- Keep the existing confirmation logic internal to the new booking function.
revoke execute on function public.confirm_visit(uuid,uuid,timestamptz,timestamptz,integer,uuid)
  from public, anon, authenticated;

create function public.book_visit(
  p_service uuid, p_worker uuid, p_start timestamptz, p_end timestamptz,
  p_price integer, p_request uuid, p_name text, p_phone text
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  ref uuid;
  contact text := btrim(regexp_replace(coalesce(p_name,''), '[[:space:]]+', ' ', 'g'));
  phone text := regexp_replace(coalesce(p_phone,''), '[[:space:]-]', '', 'g');
begin
  if length(contact) not between 2 and 80 or phone !~ '^(0|[+]233)[1-9][0-9]{8}$' then
    raise exception 'Invalid contact';
  end if;
  ref := public.confirm_visit(p_service,p_worker,p_start,p_end,p_price,p_request);
  if ref is null then return null; end if;
  update public.appointments
    set customer_name = contact, customer_phone = '+233' || right(phone,9)
    where id = ref and customer_id = auth.uid() and request_id = p_request
      and customer_name is null;
  return ref;
end;
$$;

-- Ignore only the customer's own visit when previewing a move.
create function public.move_slots(
  p_id uuid, p_day date
)
returns table (starts_at timestamptz, ends_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  with eligible as (
    select old_visit.starts_at as original, w.id, h.opens, h.closes, h.pause_from, h.pause_to,
           make_interval(mins => s.minutes) as duration
    from public.services s
    join public.worker_services ws on ws.service_id = s.id
    join public.workers w on w.id = ws.worker_id and w.branch_id = s.branch_id
    join public.branches br on br.id = s.branch_id
    join public.businesses b on b.id = br.business_id
    join public.worker_hours h on h.worker_id = w.id
      and h.weekday = extract(isodow from p_day)
    join public.appointments old_visit on old_visit.service_id = s.id
      and old_visit.worker_id = w.id
    where old_visit.id = p_id and old_visit.customer_id = auth.uid()
      and old_visit.status = 'confirmed' and old_visit.starts_at > now()
      and old_visit.ends_at - old_visit.starts_at = make_interval(mins => s.minutes)
      and b.bookings_open and s.active and w.active and w.listed
      and b.public_slug is not null and h.opens is not null
      and old_visit.branch_id = br.id
      and p_day between (now() at time zone 'Africa/Accra')::date
                    and (now() at time zone 'Africa/Accra')::date + 30
      and not (w.mode_date is not distinct from p_day
        and p_day = (now() at time zone 'Africa/Accra')::date
        and w.day_mode = 'Unavailable')
  ), candidates as (
    select e.id, x at time zone 'Africa/Accra' as start_time,
           (x + e.duration) at time zone 'Africa/Accra' as end_time
    from eligible e
    cross join lateral generate_series(
      p_day + e.opens, p_day + e.closes - e.duration, interval '15 minutes'
    ) as times(x)
    where (x at time zone 'Africa/Accra') <> e.original
      and (e.pause_from is null or x + e.duration <= p_day + e.pause_from
        or x >= p_day + e.pause_to)
  )
  select distinct c.start_time, c.end_time
  from candidates c
  where c.start_time > now()
    and not exists (
      select 1 from public.appointments a
      where a.id <> p_id and a.status = 'confirmed'
        and (a.worker_id = c.id or a.customer_id = auth.uid())
        and a.starts_at < c.end_time and a.ends_at > c.start_time
    )
  order by 1;
$$;

create function public.move_visit(p_id uuid, p_expected timestamptz, p_start timestamptz)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  visit public.appointments%rowtype;
  target date := (p_start at time zone 'Africa/Accra')::date;
  finish timestamptz;
begin
  select * into visit from public.appointments
    where id = p_id and customer_id = auth.uid() and status = 'confirmed'
      and starts_at = p_expected and starts_at > clock_timestamp()
    for update;
  if not found then return false; end if;

  perform 1 from public.services s
    join public.branches br on br.id = s.branch_id
    join public.businesses b on b.id = br.business_id
    join public.worker_services ws on ws.service_id = s.id
    join public.workers w on w.id = ws.worker_id
    join public.worker_hours h on h.worker_id = w.id
    where s.id = visit.service_id and w.id = visit.worker_id
      and h.weekday = extract(isodow from target)
    for share of s, br, b, ws, w, h;
  if not found then return false; end if;

  select t.ends_at into finish from public.move_slots(p_id,target) t
    where t.starts_at = p_start;
  if not found then return false; end if;
  update public.appointments set starts_at = p_start, ends_at = finish
    where id = p_id and least(p_start, starts_at) > clock_timestamp();
  return found;
exception when exclusion_violation then
  return false;
end;
$$;

create function public.finish_visit(p_id uuid, p_expected timestamptz, p_status text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  update public.appointments a set status = p_status
    where a.id = p_id and a.status = 'confirmed' and a.starts_at = p_expected
      and p_status in ('completed','no_show') and a.ends_at <= clock_timestamp()
      and exists (
        select 1 from public.branches br join public.businesses b on b.id = br.business_id
        where br.id = a.branch_id and b.owner_id = auth.uid()
      );
  return found;
end;
$$;

revoke execute on function public.cancel_visit(uuid) from public, anon, authenticated;

create function public.cancel_visit_at(p_id uuid, p_expected timestamptz)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  update public.appointments a set status = 'cancelled'
  where a.id = p_id and a.starts_at = p_expected and a.status = 'confirmed' and a.starts_at > clock_timestamp()
    and (a.customer_id = auth.uid() or exists (
      select 1 from public.branches br join public.businesses b on b.id = br.business_id
      where br.id = a.branch_id and b.owner_id = auth.uid()
    ));
  return found;
end;
$$;

revoke all on function
  public.book_visit(uuid,uuid,timestamptz,timestamptz,integer,uuid,text,text),
  public.move_slots(uuid,date), public.move_visit(uuid,timestamptz,timestamptz),
  public.cancel_visit_at(uuid,timestamptz), public.finish_visit(uuid,timestamptz,text) from public, anon, authenticated;
grant execute on function
  public.book_visit(uuid,uuid,timestamptz,timestamptz,integer,uuid,text,text),
  public.move_slots(uuid,date), public.move_visit(uuid,timestamptz,timestamptz),
  public.cancel_visit_at(uuid,timestamptz), public.finish_visit(uuid,timestamptz,text) to authenticated;

commit;