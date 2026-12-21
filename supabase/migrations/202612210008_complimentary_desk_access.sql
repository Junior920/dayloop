begin;

-- INCLUDE COMPLIMENTARY SUBSCRIPTIONS
-- PRESERVE EXISTING VIEW SETTINGS

do $$
declare
  definition text;
  updated_definition text;
  settings text;
begin

  select pg_get_viewdef(
    'dayloop_internal.desk_roles'::regclass,
    true
  )
  into definition;

  select string_agg(
    format('%I = %L', option_name, option_value),
    ', '
  )
  into settings
  from pg_class c
  cross join lateral pg_options_to_table(c.reloptions)
  where c.oid = 'dayloop_internal.desk_roles'::regclass;

  if position('complimentary' in definition) > 0 then
    return;
  end if;

  updated_definition := replace(
    definition,
    '''trialing''::text',
    '''trialing''::text, ''complimentary''::text'
  );

  if updated_definition = definition then
    raise exception 'Existing desk access definition unexpected';
  end if;

  execute format(
    'create or replace view dayloop_internal.desk_roles %s as %s',
    case
      when settings is null then ''
      else 'with (' || settings || ')'
    end,
    updated_definition
  );

end;
$$;

commit;