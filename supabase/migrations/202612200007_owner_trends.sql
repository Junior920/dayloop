begin;

create or replace function public.owner_summary_trends(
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
  cutoff date;
  since_day date;

begin

  -- LOAD EXISTING AUTHORISED REPORT

  report := public.owner_summary_waits(
    p_shop,
    p_branch,
    p_days
  );

  if report is null then
    return null;
  end if;

  -- CALCULATE PREVIOUS REPORTING PERIOD

  cutoff :=
    (now() at time zone 'Africa/Accra')::date
    + 1 - p_days;

  since_day := cutoff - p_days;

  return report || jsonb_build_object(

    'previous',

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

      -- PREVIOUS QUEUE AND APPOINTMENT RECORDS

      visits as (

        select
          q.status::text as state,
          q.price_pesewas as price

        from public.queue_tickets q

        join locations b
          on b.id = q.branch_id

        where q.ticket_day >= since_day
          and q.ticket_day < cutoff

        union all

        select
          a.status::text,
          a.price_pesewas

        from public.appointments a

        join locations b
          on b.id = a.branch_id

        where a.starts_at >= (
          since_day::timestamp
          at time zone 'Africa/Accra'
        )

          and a.starts_at < (
            cutoff::timestamp
            at time zone 'Africa/Accra'
          )

      )

      -- GENERATE COMPARISON STATISTICS

      select jsonb_build_object(

        'period',

        to_char(since_day, 'DD Mon YYYY') ||

        case
          when p_days = 1 then ''
          else ' – ' ||
            to_char(cutoff - 1, 'DD Mon YYYY')
        end,

        'completed',

        count(*) filter (
          where state = 'completed'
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
        )

      )

      from visits

    )

  );

end;
$$;

revoke all on function public.owner_summary_trends(
  uuid,
  uuid,
  integer
) from public, anon;

grant execute on function public.owner_summary_trends(
  uuid,
  uuid,
  integer
) to authenticated;

notify pgrst, 'reload schema';

commit;