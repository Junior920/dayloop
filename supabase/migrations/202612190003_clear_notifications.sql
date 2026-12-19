begin;

alter table public.notifications
add column dismissed_id bigint;

create or replace function public.my_inbox(
  p_before bigint default null,
  p_read bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  d date := (now() at time zone 'Africa/Accra')::date;

begin
  if me is null then
    return null;
  end if;

  update public.notifications
  set read_at = now()
  where recipient = me
    and id = p_read
    and read_at is null
    and dismissed_id is distinct from id;

  return (
    with visible as not materialized (
      select *
      from public.notifications
      where recipient = me
        and dismissed_id is distinct from id
        and (
          progress_day is null
          or progress_day = d
        )
    )

    select jsonb_build_object(
      'unread',
      (
        select count(*)
        from visible
        where read_at is null
      ),

      'items',
      coalesce((
        select jsonb_agg(
          to_jsonb(n)
          order by n.id::bigint desc
        )
        from (
          select
            a.id::text as id,
            a.title,
            a.detail,
            a.read_at is null as unread,

            to_char(
              a.created_at at time zone 'Africa/Accra',
              'DD Mon YYYY · HH24:MI'
            ) as stamp

          from visible a
          where p_before is null
            or a.id < p_before
          order by a.id desc
          limit 11
        ) n
      ), '[]'::jsonb)
    )
  );
end;
$$;

-- DELETE OR CLEAR NOTIFICATIONS

create function public.clear_inbox(
  p_scope text,
  p_id bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();

begin
  if me is null
    or p_id is null
    or p_scope is null
    or p_scope not in ('one', 'read', 'all')
  then
    return null;
  end if;

  -- Remove ordinary notifications

  delete from public.notifications
  where recipient = me
    and id <= p_id
    and progress_ticket is null
    and reminder_for is null
    and (
      p_scope = 'all'
      or (p_scope = 'one' and id = p_id)
      or (
        p_scope = 'read'
        and read_at is not null
      )
    );

  -- Dismiss current queue alerts and reminders

  update public.notifications
  set
    dismissed_id = id,
    read_at = coalesce(read_at, now())

  where recipient = me
    and id <= p_id
    and dismissed_id is distinct from id
    and (
      progress_ticket is not null
      or reminder_for is not null
    )
    and (
      p_scope = 'all'
      or (p_scope = 'one' and id = p_id)
      or (
        p_scope = 'read'
        and read_at is not null
      )
    );

  return public.my_inbox();
end;
$$;

revoke all on function
public.clear_inbox(text,bigint)
from public, anon;

grant execute on function
public.clear_inbox(text,bigint)
to authenticated;

notify pgrst, 'reload schema';

commit;