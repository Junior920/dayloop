begin;

set local search_path = pg_catalog;

-- ADMINISTRATOR SUSPENSION PERMISSIONS

do $migration$

declare

  ac text := pg_get_functiondef(
    'public.admin_account_control(uuid,text,integer,text,text)'::regprocedure
  );

  bc text := pg_get_functiondef(
    'public.admin_business_control(uuid,text,integer,text,text)'::regprocedure
  );

  -- AUTHORISED ADMINISTRATOR ROLES

  guard constant text := $guard$

    if (
      dayloop_internal.current_admin_role()
      in ('super_admin','operations')
    ) is not true then

      raise exception 'Access denied'
        using errcode = '42501';

    end if;

  $guard$;

  -- PROTECT AGAINST SIMULTANEOUS ROLE CHANGES

  locks constant text := $locks$

    lock table

      dayloop_internal.platform_admins,

      dayloop_internal.delegated_admins

    in share mode;

  $locks$;

  mark text;

begin

  -- VERIFY EXISTING ACCOUNT FUNCTION

  foreach mark in array array[

    '-- VERIFY ADMINISTRATOR',

    '-- VERIFY TARGET ACCOUNT',

    '-- PROTECT ADMINISTRATORS',

    'stamp := clock_timestamp();',

    'if protected then'

  ]

  loop

    if array_length(
      string_to_array(ac, mark),
      1
    ) is distinct from 2

    then

      raise exception
        'Check account function near %',
        mark;

    end if;

  end loop;

  -- VERIFY EXISTING BUSINESS FUNCTION

  foreach mark in array array[

    '-- VERIFY PLATFORM ADMINISTRATOR',

    '-- VALIDATE ACTION',

    '-- LOCK BUSINESS DURING CHANGES',

    '-- FIND CURRENT SUSPENSION'

  ]

  loop

    if array_length(
      string_to_array(bc, mark),
      1
    ) is distinct from 2

    then

      raise exception
        'Check business function near %',
        mark;

    end if;

  end loop;

  -- UPDATE ACCOUNT MANAGEMENT PERMISSIONS

  ac := split_part(
    ac,
    '-- VERIFY ADMINISTRATOR',
    1
  )

  || guard ||

  $sql$

    if p_action <> 'view' then

      perform pg_advisory_xact_lock(
        hashtextextended(p_account::text, 0)
      );

  $sql$

  || locks || guard ||

  $sql$

    end if;

    -- VERIFY TARGET ACCOUNT

  $sql$

  || split_part(
    ac,
    '-- VERIFY TARGET ACCOUNT',
    2
  );

  -- PROTECT ALL ADMINISTRATOR ACCOUNTS

  ac := split_part(
    ac,
    '-- PROTECT ADMINISTRATORS',
    1
  )

  || $sql$

    protected := p_account = actor

      or exists (

        select 1
        from dayloop_internal.platform_admins

        where user_id = p_account

      )

      or exists (

        select 1
        from dayloop_internal.delegated_admins

        where user_id = p_account

      );

    stamp := clock_timestamp();

  $sql$

  || split_part(
    ac,
    'stamp := clock_timestamp();',
    2
  );

  -- UPDATE BUSINESS MANAGEMENT PERMISSIONS

  bc := split_part(
    bc,
    '-- VERIFY PLATFORM ADMINISTRATOR',
    1
  )

  || guard ||

  split_part(
    bc,
    '-- VALIDATE ACTION',
    2
  );

  -- RECHECK PERMISSIONS BEFORE CHANGES

  bc := replace(

    bc,

    '-- LOCK BUSINESS DURING CHANGES',

    'if p_action <> ''view'' then '

    || locks

    || guard

    || ' end if;'

  );

  -- PREVENT OPERATIONS ADMINISTRATORS
  -- FROM CHANGING THEIR OWN BUSINESS SUSPENSION

  bc := replace(

    bc,

    '-- FIND CURRENT SUSPENSION',

    $sql$

      if p_action <> 'view'

        and dayloop_internal.current_admin_role()
          = 'operations'

        and exists (

          select 1
          from public.businesses

          where id = p_business

            and owner_id = actor

        )

      then

        raise exception
          'Cannot change your own business suspension'

          using errcode = '42501';

      end if;

    $sql$

  );

  -- SAVE UPDATED FUNCTIONS

  execute ac;

  execute bc;

end;

$migration$;

commit;