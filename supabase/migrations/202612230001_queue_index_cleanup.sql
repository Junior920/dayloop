begin;

-- Remove the redundant queue ordering index.
-- Retain active_queue_order for active worker queue queries.

drop index if exists public.queue_worker_today;

commit;
