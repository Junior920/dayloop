BEGIN;

CREATE OR REPLACE FUNCTION public.hide_customer_appointment(
    p_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN false;
    END IF;

    UPDATE public.appointments
    SET customer_hidden_at = now()
    WHERE id = p_id
      AND customer_id = auth.uid()
      AND customer_hidden_at IS NULL
      AND (
          status IN (
              'completed',
              'cancelled',
              'no_show'
          )
          OR (
              status = 'confirmed'
              AND ends_at <= now()
              AND checked_in_at IS NULL
              AND serving_at IS NULL
          )
      );

    RETURN FOUND;
END;
$$;

REVOKE ALL
ON FUNCTION public.hide_customer_appointment(uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE
ON FUNCTION public.hide_customer_appointment(uuid)
TO authenticated;

COMMIT;