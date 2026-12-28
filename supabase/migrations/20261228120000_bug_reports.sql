-- Bug reports: a member sends one from Settings ("버그 신고"); administrators
-- read them in the admin "버그 신고" tab and mark them reviewed.
--
-- Server-only table: no member or anon access. Members write only through
-- submit_bug_report() (own account, current device, 10 per 24 hours), admins
-- read and update only through the two admin functions, which check is_admin().
--
-- Kept as short as useful: 90 days after an admin marked the report reviewed,
-- and never longer than 12 months. The daily retention job calls
-- cleanup_old_bug_reports(). A report also goes away with the member's account
-- (ON DELETE CASCADE).
--
-- Order: apply this migration, then deploy the Edge Functions
-- (export-my-data and privacy-retention-sync use the table), then the frontend.

BEGIN;

CREATE TABLE IF NOT EXISTS public.bug_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  area text NOT NULL CHECK (area IN ('map', 'checkin', 'stamps', 'account', 'other')),
  description text NOT NULL CHECK (char_length(description) BETWEEN 10 AND 2000),
  app_version text CHECK (char_length(app_version) <= 60),
  device text CHECK (char_length(device) <= 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS bug_reports_user_created_idx ON public.bug_reports (user_id, created_at);
CREATE INDEX IF NOT EXISTS bug_reports_reviewed_by_idx ON public.bug_reports (reviewed_by);

ALTER TABLE public.bug_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.bug_reports FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.bug_reports TO service_role;

COMMENT ON TABLE public.bug_reports IS
  'Bug reports from members. Deleted 90 days after review, at the latest after 12 months, by cleanup_old_bug_reports() (daily retention job), and with the account.';

-- Admin changes are recorded like other admin changes (field names only).
DROP TRIGGER IF EXISTS audit_admin_changes ON public.bug_reports;
CREATE TRIGGER audit_admin_changes
  AFTER UPDATE OR DELETE ON public.bug_reports
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_action();

CREATE OR REPLACE FUNCTION public.submit_bug_report(
  p_area text,
  p_description text,
  p_app_version text DEFAULT NULL,
  p_device text DEFAULT NULL
)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  caller uuid := (SELECT auth.uid());
BEGIN
  IF caller IS NULL OR NOT public.is_current_device_session() THEN
    RAISE EXCEPTION 'login required' USING ERRCODE = '42501';
  END IF;

  -- One at a time per member, so parallel requests cannot pass the limit.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bug_report:' || caller::text, 0));
  IF (
    SELECT count(*) FROM public.bug_reports AS b
    WHERE b.user_id = caller AND b.created_at > now() - interval '24 hours'
  ) >= 10 THEN
    RAISE EXCEPTION 'too many bug reports' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.bug_reports (user_id, area, description, app_version, device)
  VALUES (
    caller,
    p_area,
    btrim(p_description, E' \t\r\n'),
    nullif(left(btrim(p_app_version), 60), ''),
    nullif(left(btrim(p_device), 120), '')
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_bug_report(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_bug_report(text, text, text, text) TO authenticated;

-- Open reports first, then the newest. Returns nothing to non-admins.
CREATE OR REPLACE FUNCTION public.admin_list_bug_reports()
 RETURNS TABLE(id uuid, area text, description text, app_version text, device text,
               created_at timestamptz, reviewed_at timestamptz, member_name text, student_number text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT b.id, b.area, b.description, b.app_version, b.device, b.created_at, b.reviewed_at,
         coalesce(
           nullif(btrim(concat(member.last_name_korean, member.first_name_korean)), ''),
           nullif(btrim(concat_ws(' ', member.first_name, member.last_name)), ''),
           '—'
         ),
         member.student_number
  FROM public.bug_reports AS b
  LEFT JOIN public.members AS member ON member.user_id = b.user_id
  WHERE public.is_admin()
  ORDER BY (b.reviewed_at IS NOT NULL), b.created_at DESC
  LIMIT 500;
$function$;

REVOKE ALL ON FUNCTION public.admin_list_bug_reports() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_bug_reports() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_bug_report_reviewed(p_report_id uuid, p_reviewed boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'admin only' USING ERRCODE = '42501';
  END IF;
  IF p_reviewed IS NULL THEN
    RAISE EXCEPTION 'reviewed state is required' USING ERRCODE = '22023';
  END IF;

  UPDATE public.bug_reports AS b
  SET reviewed_at = CASE WHEN p_reviewed THEN now() END,
      reviewed_by = CASE WHEN p_reviewed THEN (SELECT auth.uid()) END
  WHERE b.id = p_report_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'bug report not found' USING ERRCODE = 'P0002';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_set_bug_report_reviewed(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_bug_report_reviewed(uuid, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.cleanup_old_bug_reports()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  deleted_count integer := 0;
BEGIN
  DELETE FROM public.bug_reports AS b
  WHERE b.reviewed_at < now() - interval '90 days'
     OR b.created_at < now() - interval '12 months';
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.cleanup_old_bug_reports() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_old_bug_reports() TO service_role;

COMMIT;
