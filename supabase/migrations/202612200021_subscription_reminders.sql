begin;

-- SUBSCRIPTION REMINDER HISTORY

create table dayloop_internal.subscription_alerts (
  shop uuid references public.businesses(id)
    on delete cascade,

  deadline timestamptz,
  stage text,

  primary key (shop, deadline, stage)
);

revoke all on dayloop_internal.subscription_alerts
from public, anon, authenticated;

-- AUTOMATIC SUBSCRIPTION REMINDERS

create function public.send_subscription_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  total integer;
begin

  with periods as (

    select
      b.id,
      b.owner_id,
      b.name,
      s.current_status as state,

      case
        when s.current_status in ('grace','expired')
          then coalesce(s.grace_ends_at,s.period_end)
        else s.period_end
      end as deadline

    from public.subscription_overview s

    join public.businesses b
      on b.id = s.business_id

    where s.current_status in (
      'trialing',
      'active',
      'grace',
      'expired'
    )

  ),

  due as (

    select *,

      case
        when state = 'expired' then 'expired'

        when deadline <= now() + interval '24 hours'
          then '1'

        when deadline <= now() + interval '72 hours'
          then '3'

        else '7'

      end as stage

    from periods

    where deadline > now() - interval '24 hours'
      and deadline <= now() + interval '168 hours'

  ),

  fresh as (

    insert into dayloop_internal.subscription_alerts(
      shop,
      deadline,
      stage
    )

    select
      id,
      deadline,
      state || stage

    from due

    on conflict do nothing

    returning shop

  )

  insert into public.notifications(
    recipient,
    title,
    detail
  )

  select
    d.owner_id,

    case d.state

      when 'expired'
        then 'Subscription access expired'

      when 'grace'
        then 'Payment grace period ending'

      when 'trialing'
        then 'Free trial ending'

      else 'Subscription period ending'

    end,

    d.name || ' · ' ||

    case
      when d.state = 'expired' then 'Ended '
      else 'Ends '
    end ||

    to_char(
      d.deadline at time zone 'Africa/Accra',
      'DD Mon YYYY, HH24:MI'
    )

    || ' Ghana time. Open Dashboard → Subscription.'

  from due d

  join fresh f
    on f.shop = d.id;

  get diagnostics total = row_count;

  return total;

end;
$$;

revoke all on function public.send_subscription_reminders()
from public, anon, authenticated;

grant execute on function public.send_subscription_reminders()
to service_role;

notify pgrst, 'reload schema';

commit;