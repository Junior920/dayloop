begin;

-- =====================================================
-- DAYLOOP LIVE WORKER DASHBOARD
-- =====================================================

create or replace function public.worker_board()

returns setof jsonb

language sql

stable

security definer

set search_path = ''

as $$

  select

    to_jsonb(s) || jsonb_build_object(

      'day', local_time::date,

      'clock', to_char(local_time, 'HH24:MI'),

      'capacity', w.max_customers,

      'batch', w.allow_batch_calls,

      'parallel', w.allow_parallel,

      'timers', w.allow_processing,

      'remaining', coalesce(

        (

          select jsonb_object_agg(

            q.ticket_no,

            greatest(

              0,

              ceil(

                extract(
                  epoch from (
                    q.processing_until - now()
                  )
                ) / 60

              )

            )

          )

          from public.queue_tickets q

          where q.worker_id = s.worker

            and q.ticket_day = local_time::date

            and q.status = 'serving'

            and q.processing_until is not null

        ),

        '{}'::jsonb

      )

    )

  from public.my_workday() s

  join public.workers w
    on w.id = s.worker

  cross join (

    select now() at time zone 'Africa/Accra'
      as local_time

  ) d;

$$;


-- PROTECT EMPLOYEE INFORMATION

revoke all on function public.worker_board()

from public, anon, authenticated;

grant execute on function public.worker_board()

to authenticated;


-- REFRESH SUPABASE API CACHE

notify pgrst, 'reload schema';

commit;


-- VERIFY INSTALLATION

select

  to_regprocedure(
    'public.worker_board()'
  )::text as function_name,

  has_function_privilege(
    'authenticated',
    'public.worker_board()',
    'execute'
  ) as can_run;