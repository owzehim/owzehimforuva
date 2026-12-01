-- GDPR-27 (CITS report v5), decisions D1 and D2 (2026-12-01).
--
-- D1: the Check-IN review no longer flags "the same store on 15 or more days".
--     It made regular customers look suspicious; misuse shows in the other
--     two patterns. Remaining reasons:
--       quick_switch  two different stores within 10 minutes
--       daily_limit   3 stores on one day (the limit)
-- D2: a "reviewed" mark is kept for 90 days (the review screen looks back at
--     most 90 days, so an older mark has no use). The daily retention job
--     calls cleanup_old_checkin_review_decisions().
--
-- Apply DEV first, then production, as this single file plus its ledger row.
-- Same function signature and return type: CREATE OR REPLACE is enough.

CREATE OR REPLACE FUNCTION public.admin_checkin_review(p_days integer DEFAULT 30)
 RETURNS TABLE(user_id uuid, member_name text, student_number text, reasons text[], latest_at timestamptz,
               reviewed_at timestamptz, reviewed_through timestamptz)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  WITH recent AS (
    SELECT r.user_id, r.store_id, r.redeemed_at,
           (r.redeemed_at AT TIME ZONE 'Europe/Amsterdam')::date AS day
    FROM public.redemptions AS r
    WHERE public.is_admin()
      AND r.user_id IS NOT NULL
      AND r.redeemed_at >= now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 90))
  ),
  ordered AS (
    SELECT recent.*,
           lag(recent.store_id) OVER w AS previous_store,
           lag(recent.redeemed_at) OVER w AS previous_at
    FROM recent
    WINDOW w AS (PARTITION BY recent.user_id ORDER BY recent.redeemed_at)
  ),
  flags AS (
    SELECT o.user_id, 'quick_switch'::text AS reason, max(o.redeemed_at) AS at
    FROM ordered AS o
    WHERE o.previous_store IS DISTINCT FROM o.store_id
      AND o.previous_at IS NOT NULL
      AND o.redeemed_at - o.previous_at <= interval '10 minutes'
    GROUP BY o.user_id
    UNION ALL
    SELECT d.user_id, 'daily_limit', max(d.last_at)
    FROM (
      SELECT recent.user_id, recent.day, count(DISTINCT recent.store_id) AS stores, max(recent.redeemed_at) AS last_at
      FROM recent GROUP BY recent.user_id, recent.day
    ) AS d
    WHERE d.stores >= 3
    GROUP BY d.user_id
  ),
  flagged AS (
    SELECT flags.user_id, array_agg(flags.reason ORDER BY flags.reason) AS reasons, max(flags.at) AS latest_at
    FROM flags
    GROUP BY flags.user_id
  )
  SELECT flagged.user_id,
         coalesce(
           nullif(btrim(concat(member.last_name_korean, member.first_name_korean)), ''),
           nullif(btrim(concat_ws(' ', member.first_name, member.last_name)), ''),
           '—'
         ),
         member.student_number,
         flagged.reasons,
         flagged.latest_at,
         CASE WHEN decision.reviewed_through >= flagged.latest_at THEN decision.reviewed_at END,
         decision.reviewed_through
  FROM flagged
  LEFT JOIN public.members AS member ON member.user_id = flagged.user_id
  LEFT JOIN public.checkin_review_decisions AS decision ON decision.user_id = flagged.user_id
  ORDER BY flagged.latest_at DESC
  LIMIT 100;
$function$;

REVOKE ALL ON FUNCTION public.admin_checkin_review(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_checkin_review(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.cleanup_old_checkin_review_decisions()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  deleted_count integer := 0;
BEGIN
  DELETE FROM public.checkin_review_decisions AS d
  WHERE d.reviewed_at < now() - interval '90 days';
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.cleanup_old_checkin_review_decisions() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_old_checkin_review_decisions() TO service_role;

COMMENT ON TABLE public.checkin_review_decisions IS
  'Admin "reviewed" marks for the Check-IN review. Deleted after 90 days by cleanup_old_checkin_review_decisions() (daily retention job), and with the account.';
