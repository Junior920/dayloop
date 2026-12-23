BEGIN;

CREATE OR REPLACE FUNCTION public.account_deletion_eligibility()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user uuid := auth.uid();
    v_businesses bigint;
    v_appointments bigint;
    v_tickets bigint;
    v_admin boolean;
    v_storage bigint;
    v_staff bigint;
BEGIN
    IF v_user IS NULL THEN
        RAISE EXCEPTION 'Authentication required'
            USING ERRCODE = '42501';
    END IF;

    SELECT count(*) INTO v_businesses
    FROM public.businesses
    WHERE owner_id = v_user;

    SELECT count(*) INTO v_appointments
    FROM public.appointments
    WHERE customer_id = v_user
      AND status = 'confirmed';

    SELECT count(*) INTO v_tickets
    FROM public.queue_tickets
    WHERE customer_id = v_user
      AND status IN ('waiting', 'called', 'serving');

    SELECT count(*) INTO v_staff
    FROM public.branch_roles
    WHERE user_id = v_user;

    SELECT (
        EXISTS (
            SELECT 1
            FROM dayloop_internal.platform_admins
            WHERE user_id = v_user
        )
        OR EXISTS (
            SELECT 1
            FROM dayloop_internal.delegated_admins
            WHERE user_id = v_user
        )
    ) INTO v_admin;

    SELECT count(*) INTO v_storage
    FROM storage.objects
    WHERE owner_id = v_user::text
       OR owner = v_user;

    RETURN jsonb_build_object(
        'eligible',
            v_businesses = 0
            AND v_appointments = 0
            AND v_tickets = 0
            AND v_staff = 0
            AND NOT v_admin
            AND v_storage = 0,
        'owned_businesses', v_businesses,
        'active_appointments', v_appointments,
        'active_tickets', v_tickets,
        'staff_roles', v_staff,
        'administrator', v_admin,
        'owned_files', v_storage
    );
END;
$$;

REVOKE ALL
ON FUNCTION public.account_deletion_eligibility()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE
ON FUNCTION public.account_deletion_eligibility()
TO authenticated;

COMMIT;
