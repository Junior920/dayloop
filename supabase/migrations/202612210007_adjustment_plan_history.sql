begin;

drop function public.admin_adjustment_history(uuid);

create function public.admin_adjustment_history(
  p_business uuid
)
returns table (
  adjustment_id uuid,
  administrator_id uuid,
  action_type text,
  previous_end timestamptz,
  new_end timestamptz,
  days_added integer,
  reason text,
  granted_plan text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin

  -- VERIFY ADMINISTRATOR

  if not exists (
    select 1
    from dayloop_internal.platform_admins a
    where a.user_id = auth.uid()
  ) then
    raise exception 'Access denied'
      using errcode = '42501';
  end if;

  -- LOAD ADJUSTMENT HISTORY

  return query

  select
    h.id,
    h.administrator_id,
    h.action_type,
    h.previous_end,
    h.new_end,
    h.days_added,
    h.reason,
    h.granted_plan,
    h.created_at

  from dayloop_internal.subscription_adjustments h

  where h.business_id = p_business

  order by h.created_at desc, h.id desc

  limit 20;

end;
$$;

revoke all on function
  public.admin_adjustment_history(uuid)
from public, anon, authenticated;

grant execute on function
  public.admin_adjustment_history(uuid)
to authenticated;

commit;