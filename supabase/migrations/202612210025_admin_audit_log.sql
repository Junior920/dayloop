begin;

-- PLATFORM ADMINISTRATOR AUDIT LOG

create function public.admin_audit_log(
  p_scope text default 'all',
  p_search text default '',
  p_page integer default 1
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$

declare

  q text := lower(btrim(coalesce(p_search, '')));

begin

  -- VERIFY ADMINISTRATOR ACCESS

  if not exists (

    select 1

    from dayloop_internal.platform_admins a

    join auth.users u
      on u.id = a.user_id

    where a.user_id = auth.uid()
      and u.deleted_at is null

      and (
        u.banned_until is null
        or u.banned_until <= statement_timestamp()
      )

  ) or public.my_account_suspended() is not false

  then

    raise exception 'Administrator access required'
      using errcode = '42501';

  end if;

  -- VALIDATE FILTERS

  if p_scope is null

    or p_scope not in (
      'all',
      'account',
      'business',
      'subscription'
    )

    or p_page is null
    or p_page < 1
    or length(q) > 100

  then

    raise exception 'Invalid audit filters'
      using errcode = '22023';

  end if;

  return (

    -- COMBINE ACCOUNT AND BUSINESS SUSPENSIONS

    with suspensions as (

      select

        'account' as scope,
        id,
        account_id as target_id,
        started_at,
        suspended_by,
        reason,
        ends_at,
        lifted_at,
        lifted_by,
        lift_reason

      from dayloop_internal.account_suspensions

      union all

      select

        'business',
        id,
        business_id,
        started_at,
        suspended_by,
        reason,
        ends_at,
        lifted_at,
        lifted_by,
        lift_reason

      from dayloop_internal.business_suspensions

    ),

    -- SEPARATE SUSPENSIONS AND REACTIVATIONS

    events as (

      select

        s.scope,
        s.id as source_id,
        s.target_id,
        e.action,
        e.occurred_at,
        e.actor_id,
        e.reason,
        s.ends_at as scheduled_end,

        null::jsonb as adjustment

      from suspensions s

      cross join lateral (

        values

          (
            'suspended',
            s.started_at,
            s.suspended_by,
            s.reason
          ),

          (
            'reactivated',
            s.lifted_at,
            s.lifted_by,
            s.lift_reason
          )

      ) e(
        action,
        occurred_at,
        actor_id,
        reason
      )

      where e.occurred_at is not null

      union all

      -- SUBSCRIPTION ADJUSTMENTS

      select

        'subscription',
        id,
        business_id,
        action_type,
        created_at,
        administrator_id,
        reason,

        null::timestamptz,

        jsonb_build_object(
          'plan', granted_plan,
          'days', days_added,
          'previous_end', previous_end,
          'new_end', new_end
        )

      from dayloop_internal.subscription_adjustments

    ),

    -- IDENTIFY ADMINISTRATORS AND TARGETS

    labeled as (

      select

        e.*,

        a.email as actor_email,

        case

          when e.scope = 'account'
            then u.email

          else b.name

        end as target_name

      from events e

      left join auth.users a
        on a.id = e.actor_id

      left join auth.users u
        on e.scope = 'account'
        and u.id = e.target_id

      left join public.businesses b
        on e.scope <> 'account'
        and b.id = e.target_id

      where p_scope = 'all'
        or e.scope = p_scope

    ),

    -- SEARCH AUDIT RECORDS

    matches as (

      select *

      from labeled

      where q = ''

        or strpos(

          lower(

            concat_ws(
              ' ',
              target_name,
              target_id,
              actor_email,
              actor_id,
              action,
              reason
            )

          ),

          q

        ) > 0

    ),

    -- PAGINATION

    page_rows as (

      select *

      from matches

      order by
        occurred_at desc,
        scope,
        source_id,
        action desc

      limit 20

      offset (p_page - 1)::bigint * 20

    )

    -- RETURN AUDIT LOG

    select jsonb_build_object(

      'total',

      (
        select count(*)
        from matches
      ),

      'records',

      coalesce(

        (

          select jsonb_agg(

            r order by
              r.occurred_at desc,
              r.scope,
              r.source_id,
              r.action desc

          )

          from page_rows r

        ),

        '[]'::jsonb

      )

    )

  );

end;

$$;

-- RESTRICT AUDIT LOG ACCESS

revoke all on function public.admin_audit_log(
  text,
  text,
  integer
)
from public, anon, authenticated;

grant execute on function public.admin_audit_log(
  text,
  text,
  integer
)
to authenticated;

commit;