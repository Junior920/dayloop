begin;

create or replace function public.owner_summary_hours(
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

  report jsonb;

  today date :=
    (now() at time zone 'Africa/Accra')::date;

  first_day date;

begin

  -- LOAD EXISTING AUTHORISED REPORT

  report := public.owner_summary(
    p_shop,
    p_branch,
    p_days
  );

  if report is null then
    return null;
  end if;

  first_day := today - (p_days - 1);

  -- ADD HOURLY STATISTICS

  return report || jsonb_build_object(

    'hours',

    (

      with locations as (

        select id

        from public.branches

        where business_id = p_shop

          and (
            p_branch is null
            or id = p_branch
          )

      ),

      -- COMPLETED QUEUE VISITS

      visits as (

        select
          q.started_at as started

        from public.queue_tickets q

        join locations b
          on b.id = q.branch_id

        where q.status = 'completed'

          and q.ticket_day
            between first_day and today

        union all

        -- COMPLETED APPOINTMENTS

        select
          a.serving_at

        from public.appointments a

        join locations b
          on b.id = a.branch_id

        where a.status = 'completed'

          and a.starts_at >= (
            first_day::timestamp
            at time zone 'Africa/Accra'
          )

          and a.starts_at < (
            (today + 1)::timestamp
            at time zone 'Africa/Accra'
          )

      ),

      -- GROUP VISITS BY HOUR

      grouped as (

        select

          extract(
            hour from started
            at time zone 'Africa/Accra'
          )::int as hour,

          count(*) as visits

        from visits

        where started is not null

        group by 1

      )

      -- RANK BUSIEST HOURS

      select coalesce(

        jsonb_agg(
          to_jsonb(g)
          order by
            g.visits desc,
            g.hour
        ),

        '[]'::jsonb

      )

      from grouped g

    )

  );

end;
$$;

revoke all on function public.owner_summary_hours(
  uuid,
  uuid,
  integer
) from public, anon;

grant execute on function public.owner_summary_hours(
  uuid,
  uuid,
  integer
) to authenticated;

notify pgrst, 'reload schema';

commit;