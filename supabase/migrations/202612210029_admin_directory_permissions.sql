begin;

set local search_path = pg_catalog;

-- DIRECTORY AND CUSTOMER ACTIVITY PERMISSIONS

do $migration$

declare

  fn regprocedure;

  ddl text;

  guard text;

  expected text;

  allowed text;

  marker constant text := 'with memberships as (';

begin

  -- IDENTIFY EXISTING FUNCTIONS

  foreach fn in array array[

    'public.admin_business_directory(text,integer)'::regprocedure,

    'public.admin_user_directory(text,text,integer)'::regprocedure,

    'public.admin_customer_activity(uuid)'::regprocedure

  ]

  loop

    -- LOAD EXISTING FUNCTION

    select pg_get_functiondef(p.oid)

    into strict ddl

    from pg_proc p

    where p.oid = fn

      and p.prosecdef

      and p.proretset

      and p.prorettype = 'record'::regtype;

    -- IDENTIFY EXISTING ACCESS CHECK

    guard := substring(
      ddl from 'if not exists.*? then'
    );

    -- BUSINESS DIRECTORY PERMISSIONS

    if fn =
      'public.admin_business_directory(text,integer)'::regprocedure

    then

      allowed := '{super_admin,operations}';

      expected :=

        'if not exists (
          select 1
          from dayloop_internal.platform_admins
          where user_id = auth.uid()
        ) then';

    else

      -- USER DIRECTORY AND CUSTOMER ACTIVITY

      allowed := '{super_admin,operations,support}';

      expected :=

        'if not exists (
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
        ) then';

    end if;

    -- VERIFY EXISTING FUNCTION STRUCTURE

    if regexp_replace(
      guard,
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
      string_to_array(ddl, guard),
      1
    ) <> 2

    then

      raise exception
        'Unexpected access check in %',
        fn;

    end if;

    -- APPLY ROLE-BASED ACCESS

    ddl := replace(

      ddl,

      guard,

      format(

        'if (
          dayloop_internal.current_admin_role()
          = any(%L::text[])
        ) is not true then',

        allowed

      )

    );

    -- INCLUDE DELEGATED ADMINISTRATORS

    if fn =
      'public.admin_user_directory(text,text,integer)'::regprocedure

    then

      if array_length(
        string_to_array(ddl, marker),
        1
      ) <> 2

      or strpos(
        ddl,
        'dayloop_internal.delegated_admins'
      ) > 0

      then

        raise exception
          'Unexpected directory structure';

      end if;

      ddl := replace(

        ddl,

        marker,

        marker || $roles$

          select

            d.user_id,

            'admin'::text as kind,

            'Platform administrator · '
              || initcap(d.role_code) as detail

          from dayloop_internal.delegated_admins d

          where not exists (

            select 1

            from dayloop_internal.platform_admins a

            where a.user_id = d.user_id

          )

          union all

        $roles$

      );

    end if;

    -- SAVE UPDATED FUNCTION

    execute ddl;

  end loop;

end;

$migration$;

commit;