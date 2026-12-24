BEGIN;

ALTER TABLE public.queue_tickets
ADD COLUMN IF NOT EXISTS customer_hidden_at timestamptz;

-- RETRIEVE THE CUSTOMER'S PAST TICKETS

CREATE OR REPLACE FUNCTION public.customer_ticket_history()
RETURNS SETOF jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT jsonb_build_object(
        'id', t.id,
        'customer_name', t.customer_name,
        'ticket_no', t.ticket_no,
        'summary', t.summary,
        'price_pesewas', t.price_pesewas,
        'status', t.status,
        'ticket_day', t.ticket_day,
        'minutes', t.minutes,
        'ahead', NULL,
        'eta', NULL,
        'serving', NULL,
        'elapsed', NULL,
        'checked_at', now()
    )
    FROM public.queue_tickets t
    WHERE t.customer_id = auth.uid()
      AND t.customer_hidden_at IS NULL
      AND t.status IN (
          'completed',
          'cancelled',
          'missed'
      )
    ORDER BY t.created_at DESC, t.id DESC;
$$;

-- REMOVE A TICKET FROM PERSONAL HISTORY

CREATE OR REPLACE FUNCTION public.hide_customer_ticket(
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

    UPDATE public.queue_tickets
    SET customer_hidden_at = now()
    WHERE id = p_id
      AND customer_id = auth.uid()
      AND customer_hidden_at IS NULL
      AND status IN (
          'completed',
          'cancelled',
          'missed'
      );

    RETURN FOUND;

END;
$$;

-- RESTRICT FUNCTION ACCESS

REVOKE ALL
ON FUNCTION public.customer_ticket_history()
FROM PUBLIC, anon, authenticated;

REVOKE ALL
ON FUNCTION public.hide_customer_ticket(uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE
ON FUNCTION public.customer_ticket_history()
TO authenticated;

GRANT EXECUTE
ON FUNCTION public.hide_customer_ticket(uuid)
TO authenticated;

COMMIT;