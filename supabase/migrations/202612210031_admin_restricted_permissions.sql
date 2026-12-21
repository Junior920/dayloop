begin;

set local search_path = pg_catalog;

-- SUPER ADMIN EXCLUSIVE PERMISSIONS

do $migration$

declare

  item record;

  ddl text;

  guard text;

  marker constant text := '-- VERIFY ADMINISTRATOR';

begin

  -- IDENTIFY RESTRICTED FUNCTIONS

  for item in

    select *

    from (

      values

        (
          'public.admin_extend_trial(uuid,integer,text,timestamptz)',
          true
        ),

        (
          'public.admin_grant_complimentary(uuid,text,integer,text,timestamptz)',
          true
        ),

        (
          'public.admin_adjustment_history(uuid)',
          false
        ),

        (
          'public.admin_audit_log(text,text,integer)',
          false
        )

    ) as rules(signature, is_change)

  loop

    -- LOAD EXISTING FUNCTION DEFINITION

    select pg_get_functiondef(p.oid)

    into strict ddl

    from pg_proc p

    where p.oid = item.signature::regprocedure

      and p.prosecdef

      and p.prolang = (

        select oid
        from pg_language
        where lanname = 'plpgsql'

      );

    -- VERIFY EXPECTED FUNCTION STRUCTURE

    if array_length(
      string_to_array(ddl, marker),
      1
    ) is distinct from 2

    or strpos(
      ddl,
      'dayloop_internal.platform_admins'
    ) = 0

    or strpos(
      ddl,
      'dayloop_internal.current_admin_role()'
    ) > 0

    then

      raise exception
        'Unexpected definition for %',
        item.signature;

    end if;

    -- REQUIRE SUPER ADMIN ACCESS

    guard := $check$

      if dayloop_internal.current_admin_role()
        is distinct from 'super_admin'

      then

    $check$

    || case

      when item.is_change then

        $deny$return 'denied';$deny$

      else

        $deny$
          raise exception 'Access denied'
            using errcode = '42501';
        $deny$

    end

    || E'\n      end if;\n\n  ';

    -- PRESERVE EXISTING SECURITY AND BUSINESS LOGIC

    execute replace(
      ddl,
      marker,
      guard || marker
    );

  end loop;

end;

$migration$;

commit;