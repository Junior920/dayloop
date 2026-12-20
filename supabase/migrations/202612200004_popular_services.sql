begin;

create or replace function public.owner_summary(
  p_shop uuid,
  p_branch uuid,
  p_days integer
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  today date :=
    (now() at time zone 'Africa/Accra')::date;

  first_day date;
begin

  if p_days is null or p_days not in (1,7,30) then
    return null;
  end if;

  first_day := today - (p_days - 1);

  -- VERIFY BUSINESS OWNERSHIP

  if not exists (
    select 1
    from public.businesses
    where id = p_shop
      and owner_id = auth.uid()
  ) then
    return null;
  end if;

  -- VERIFY BRANCH

  if p_branch is not null and not exists (
    select 1
    from public.branches
    where id = p_branch
      and business_id = p_shop
  ) then
    return null;
  end if;

  return (

    with locations as (

      select id, name
      from public.branches
      where business_id = p_shop
        and (
          p_branch is null
          or id = p_branch
        )

    ),

    -- QUEUE TICKETS AND APPOINTMENTS

    visits as (

      select
        b.id as branch_id,
        b.name as branch,
        q.worker_id,
        q.service_id,
        true as queued,
        q.status::text as state,
        q.price_pesewas as price

      from public.queue_tickets q
      join locations b on b.id = q.branch_id

      where q.ticket_day between first_day and today

      union all

      select
        b.id,
        b.name,
        a.worker_id,
        a.service_id,
        false,
        a.status::text,
        a.price_pesewas

      from public.appointments a
      join locations b on b.id = a.branch_id

      where a.starts_at >= (
        first_day::timestamp at time zone 'Africa/Accra'
      )
      and a.starts_at < (
        (today + 1)::timestamp at time zone 'Africa/Accra'
      )

    ),

    -- WORKER PERFORMANCE

    team as (

      select
        v.branch_id,
        v.branch,
        w.id as worker_id,

        coalesce(
          w.name,
          'Unassigned or former worker'
        ) as name,

        count(*) filter (
          where v.queued
        ) as queue,

        count(*) filter (
          where not v.queued
        ) as bookings,

        coalesce(sum(v.price), 0) as value

      from visits v

      left join public.workers w
        on w.id = v.worker_id
        and w.branch_id = v.branch_id

      where v.state = 'completed'

      group by
        v.branch_id,
        v.branch,
        w.id,
        w.name

    ),

    -- POPULAR SERVICES

    popular as (

      select
        v.branch_id,
        v.branch,
        s.id as service_id,

        coalesce(
          s.name,
          'Unlisted service'
        ) as name,

        count(*) as visits,

        count(*) filter (
          where v.queued
        ) as queue,

        count(*) filter (
          where not v.queued
        ) as bookings,

        coalesce(sum(v.price), 0) as value

      from visits v

      left join public.services s
        on s.id = v.service_id
        and s.branch_id = v.branch_id

      where v.state = 'completed'

      group by
        v.branch_id,
        v.branch,
        s.id,
        s.name

    )

    -- FINAL REPORT

    select jsonb_build_object(

      'period',
      to_char(first_day, 'DD Mon YYYY') ||
      case
        when p_days = 1 then ''
        else ' – ' || to_char(today, 'DD Mon YYYY')
      end,

      'queue',
      count(*) filter (
        where queued and state = 'completed'
      ),

      'bookings',
      count(*) filter (
        where not queued and state = 'completed'
      ),

      'cancelled',
      count(*) filter (
        where state = 'cancelled'
      ),

      'missed',
      count(*) filter (
        where state in ('missed', 'no_show')
      ),

      'value',
      coalesce(
        sum(price) filter (
          where state = 'completed'
        ),
        0
      ),

      'services',
      coalesce((
        select jsonb_agg(
          to_jsonb(p)
          order by
            p.visits desc,
            p.value desc,
            p.name,
            p.branch,
            p.branch_id,
            p.service_id
        )
        from popular p
      ), '[]'::jsonb),

      'team',
      coalesce((
        select jsonb_agg(
          to_jsonb(t)
          order by
            (t.queue + t.bookings) desc,
            t.branch,
            t.name,
            t.worker_id
        )
        from team t
      ), '[]'::jsonb)

    )

    from visits

  );

end;
$$;

revoke all on function public.owner_summary(
  uuid, uuid, integer
) from public, anon;

grant execute on function public.owner_summary(
  uuid, uuid, integer
) to authenticated;

notify pgrst, 'reload schema';

commit;