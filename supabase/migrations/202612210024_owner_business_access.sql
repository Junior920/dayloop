begin;

-- BUSINESS OWNER SUSPENSION STATUS

create function public.owner_business_access(
  p_business uuid
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$

  select jsonb_build_object(
    'suspended', s.id is not null,
    'ends_at', s.ends_at
  )

  from public.businesses b

  left join lateral (

    select
      x.id,
      x.ends_at

    from dayloop_internal.business_suspensions x

    where x.business_id = b.id
      and x.lifted_at is null
      and x.started_at <= statement_timestamp()

      and (
        x.ends_at is null
        or x.ends_at > statement_timestamp()
      )

    order by x.ends_at desc nulls first

    limit 1

  ) s on true

  where b.id = p_business
    and b.owner_id = auth.uid()
    and public.my_account_suspended() is false;

$$;

-- RESTRICT ACCESS

revoke all on function public.owner_business_access(uuid)
from public, anon, authenticated;

grant execute on function public.owner_business_access(uuid)
to authenticated;

commit;