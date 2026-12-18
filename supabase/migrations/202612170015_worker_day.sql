begin;

-- =====================================================
-- DAYLOOP PERSONAL WORKER DASHBOARD
-- =====================================================

create function public.my_workday()

returns table (

  worker uuid,

  shop text,

  location text,

  person text,

  title text,

  hours text,

  pause text,

  mode text,

  visits jsonb,

  completed bigint

)

language sql

stable

security definer

set search_path = ''

as $$

  -- CURRENT BUSINESS DATE IN GHANA

  with local_day as (

    select
      (now() at time zone 'Africa/Accra')::date as d

  )

  select

    w.id,

    b.name,

    br.name,

    w.name,

    w.job_title,

    to_char(h.opens, 'HH24:MI')
      || ' - ' ||
    to_char(h.closes, 'HH24:MI'),

    to_char(h.pause_from, 'HH24:MI')
      || ' - ' ||
    to_char(h.pause_to, 'HH24:MI'),

    case
      when w.mode_date = d then w.day_mode
      else 'Auto'
    end,

    coalesce(daylist.items, '[]'::jsonb),

    daylist.done


  -- VERIFY EMPLOYEE ACCOUNT CONNECTION

  from public.branch_roles r

  join public.workers w

    on w.id = r.worker_id

    and w.branch_id = r.branch_id

  join public.branches br

    on br.id = w.branch_id

  join public.businesses b

    on b.id = br.business_id

  cross join local_day


  -- LOAD TODAY'S WORKING HOURS

  left join public.worker_hours h

    on h.worker_id = w.id

    and h.weekday = extract(isodow from d)


  -- PERSONAL QUEUE AND APPOINTMENTS

  cross join lateral (

    select

      jsonb_agg(
        to_jsonb(v)
        order by v.kind, v.slot, v.num
      )

      filter (
        where v.state <> 'completed'
      ) as items,

      count(*) filter (
        where v.state = 'completed'
      ) as done

    from (

      -- LIVE QUEUE CUSTOMERS

      select

        'A' as kind,

        q.ticket_no as num,

        q.customer_name as customer,

        s.name as service,

        q.status as state,

        null::text as slot

      from public.queue_tickets q

      join public.services s
        on s.id = q.service_id

      where q.worker_id = w.id

        and q.ticket_day = d

        and q.status in (
          'waiting',
          'called',
          'serving',
          'completed'
        )


      union all


      -- SCHEDULED APPOINTMENTS

      select

        'B',

        a.ticket_no,

        a.customer_name,

        s.name,

        case

          when a.status = 'completed'
            then 'completed'

          when a.serving_at is not null
            then 'serving'

          when a.ends_at <= now()
            then 'outcome pending'

          when a.checked_in_at is not null
            then 'checked in'

          else 'confirmed'

        end,

        to_char(
          a.starts_at at time zone 'Africa/Accra',
          'HH24:MI'
        )

      from public.appointments a

      join public.services s
        on s.id = a.service_id

      where a.worker_id = w.id

        and a.ticket_day = d

        and a.status in (
          'confirmed',
          'completed'
        )

    ) v

  ) daylist


  -- EMPLOYEES CAN ONLY ACCESS THEIR OWN WORK

  where r.user_id = auth.uid()

    and r.role = 'worker'

    and w.active

  order by b.name, br.name;

$$;


-- PROTECT WORKER DASHBOARD ACCESS

revoke all on function public.my_workday()

from public, anon, authenticated;


grant execute on function public.my_workday()

to authenticated;

commit;