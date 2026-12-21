begin;

set local search_path = pg_catalog;

-- FINANCIAL ADMINISTRATOR PERMISSIONS

do $migration$

declare

  fn regprocedure;

  ddl text;

  guard text;

begin

  -- IDENTIFY FINANCIAL FUNCTIONS

  foreach fn in array array[

    'public.admin_payment_trends()'::regprocedure,

    'public.admin_plan_analytics()'::regprocedure,

    'public.admin_transactions(text,text,text,integer)'::regprocedure

  ]

  loop

    -- LOAD EXISTING FUNCTION DEFINITION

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

    -- VERIFY EXISTING STRUCTURE

    if regexp_replace(
      guard,
      '[[:space:]]+',
      ' ',
      'g'
    )

    is distinct from

    'if not exists ( select 1 from dayloop_internal.platform_admins where user_id = auth.uid() ) then'

    or array_length(
      string_to_array(ddl, guard),
      1
    ) <> 2

    then

      raise exception
        'Unexpected access check in %',
        fn;

    end if;

    -- ALLOW SUPER ADMIN AND FINANCE ONLY

    execute replace(

      ddl,

      guard,

      $check$if (
        dayloop_internal.current_admin_role()
        in ('super_admin', 'finance')
      ) is not true then$check$

    );

  end loop;

end;

$migration$;

commit;