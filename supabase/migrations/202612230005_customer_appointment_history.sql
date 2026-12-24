BEGIN;

ALTER TABLE public.appointments
ADD COLUMN IF NOT EXISTS customer_hidden_at timestamptz;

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
      AND status IN (
          'completed',
          'cancelled',
          'no_show'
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