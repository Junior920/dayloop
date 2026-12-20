begin;

create or replace function public.owner_summary_waits(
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

  report := public.owner_summary_hours(
    p_shop,
    p_branch,
    p_days
  );

  if report is null then
    return null;
  end if;

  first_day := today - (p_days - 1);

  return report || jsonb_build_object(

    'waits',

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

      -- COLLECT VALID WAITING TIMES

      samples as (

        select
          true as queued,
          q.started_at - q.created_at as elapsed

        from public.queue_tickets q

        join locations b
          on b.id = q.branch_id

        where q.status = 'completed'

          and q.ticket_day
            between first_day and today

          and q.started_at >= q.created_at

        union all

        -- APPOINTMENT WAITING TIMES

        select
          false,
          a.serving_at - a.checked_in_at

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

          and a.serving_at >= a.checked_in_at

      )

      -- CALCULATE AVERAGES IN MINUTES

      select jsonb_build_object(

        'queue',

        count(*) filter (
          where queued
        ),

        'bookings',

        count(*) filter (
          where not queued
        ),

        'queue_minutes',

        round(
          avg(extract(epoch from elapsed))
          filter (where queued) / 60,
          1
        ),

        'booking_minutes',

        round(
          avg(extract(epoch from elapsed))
          filter (where not queued) / 60,
          1
        )

      )

      from samples

    )

  );

end;
$$;

revoke all on function public.owner_summary_waits(
  uuid,
  uuid,
  integer
) from public, anon;

grant execute on function public.owner_summary_waits(
  uuid,
  uuid,
  integer
) to authenticated;

notify pgrst, 'reload schema';

commit;