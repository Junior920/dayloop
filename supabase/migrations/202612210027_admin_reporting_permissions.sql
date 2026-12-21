begin;

set local search_path = pg_catalog;

-- UPDATE ADMINISTRATOR REPORTING PERMISSIONS

do $migration$

declare

  item record;

  ddl text;

  old_check text;

  expected text;

  new_check text;

begin

  -- DEFINE REPORT ACCESS BY ROLE

  for item in

    select *

    from (

      values

        (
          'platform_overview',
          '{super_admin,operations,support,finance}'
        ),

        (
          'admin_account_activity',
          '{super_admin,operations,support}'
        ),

        (
          'admin_business_growth',
          '{super_admin,operations}'
        ),

        (
          'admin_payment_overview',
          '{super_admin,finance}'
        )

    ) as rules(fn, roles)

  loop

    -- LOAD EXISTING FUNCTION

    select pg_get_functiondef(p.oid)

    into strict ddl

    from pg_proc p

    where p.oid =
      format(
        'public.%I()',
        item.fn
      )::regprocedure

      and p.prosecdef

      and p.prorettype = 'jsonb'::regtype;

    -- IDENTIFY EXISTING ACCESS CHECK

    old_check := substring(

      ddl from
      'if not exists[[:space:]]*[(].*?[)][[:space:]]+then'

    );

    -- VERIFY EXPECTED FUNCTION STRUCTURE

    expected := case

      when item.fn = 'admin_account_activity'

      then

        'if not exists (
          select 1
          from dayloop_internal.platform_admins a
          join auth.users u
          on u.id = a.user_id
          where a.user_id = auth.uid()
          and u.deleted_at is null
          and (
            u.banned_until is null
            or u.banned_until <= stamp
          )
        ) then'

      else

        'if not exists (
          select 1
          from dayloop_internal.platform_admins
          where user_id = auth.uid()
        ) then'

    end;

    -- STOP IF EXISTING CODE HAS CHANGED

    if regexp_replace(
      old_check,
      '[[:space:]]+',
      '',
      'g'
    )

    is distinct from

    regexp_replace(
      expected,
      '[[:space:]]+',
      '',
      'g'
    )

    or array_length(
      string_to_array(ddl, old_check),
      1
    ) <> 2

    then

      raise exception
        'Unexpected access check in %',
        item.fn;

    end if;

    -- APPLY ROLE-BASED PERMISSION CHECK

    new_check := format(

      'if (
        dayloop_internal.current_admin_role()
        = any(%L::text[])
      ) is not true then',

      item.roles

    );

    -- PRESERVE EXISTING REPORT LOGIC

    execute replace(
      ddl,
      old_check,
      new_check
    );

  end loop;

end;

$migration$;

commit;