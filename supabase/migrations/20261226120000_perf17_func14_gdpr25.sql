-- PERF-17, FUNC-14, GDPR-25 (CITS report v5). Apply BEFORE deploying the Edge
-- Functions that use it (privacy-retention-sync and the Sheet functions).
-- Safe with the previous functions: they ignore the new column and function.

BEGIN;

-- PERF-17: measure the board as text. pg_column_size() measures the stored,
-- possibly compressed value, so a much larger board could pass.
ALTER TABLE public.restaurants
  DROP CONSTRAINT IF EXISTS restaurants_scrap_board_shape_check,
  ADD CONSTRAINT restaurants_scrap_board_shape_check
    CHECK (
      jsonb_typeof(scrap_board) = 'object'
      AND jsonb_typeof(scrap_board -> 'items') = 'array'
      AND jsonb_array_length(scrap_board -> 'items') <= 60
      AND octet_length(scrap_board::text) <= 131072
    );

-- FUNC-14: final state for a Google Sheets row that keeps failing.
ALTER TABLE public.sheet_queue
  ADD COLUMN IF NOT EXISTS gave_up_at timestamptz;

COMMENT ON COLUMN public.sheet_queue.gave_up_at IS
  'Set after 30 failed attempts; the retry job then skips the row. To try again: attempts = 0, gave_up_at = NULL, next_attempt_at = now().';

-- GDPR-25: records of administrator changes are kept 12 months. service_role
-- still has only SELECT and INSERT on the table; it can remove old records
-- only through this function, never chosen ones.
CREATE OR REPLACE FUNCTION public.cleanup_old_admin_action_audit()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  deleted_count integer := 0;
BEGIN
  DELETE FROM public.admin_action_audit AS a
  WHERE a.created_at < now() - interval '12 months';
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.cleanup_old_admin_action_audit() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_old_admin_action_audit() TO service_role;

COMMENT ON TABLE public.admin_action_audit IS
  'Administrator changes: who, when, which record and which field names (no values). Deleted after 12 months by cleanup_old_admin_action_audit() (daily retention job).';

COMMIT;
