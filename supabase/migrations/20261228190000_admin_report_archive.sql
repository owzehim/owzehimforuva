-- Admin report lists (신고 검토, 버그 신고):
--   1. An administrator can take a completed report off the list ("목록에서
--      제거"). The row stays: archived_at only hides it. Retention does not
--      change (bug reports 90 days after review, content reports 12 months
--      after the decision), because reviewed_at is not touched.
--   2. A bug report no longer needs at least 10 characters, only some text.
--
-- Order: apply this migration before the frontend that reads archived_at.
-- The previous frontend keeps working with it.

BEGIN;

ALTER TABLE public.bug_reports ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE public.restaurant_note_reports ADD COLUMN IF NOT EXISTS archived_at timestamptz;

COMMENT ON COLUMN public.bug_reports.archived_at IS
  'When an administrator took the completed report off the admin list. The row is kept until its retention ends.';
COMMENT ON COLUMN public.restaurant_note_reports.archived_at IS
  'When an administrator took the completed report off the admin list. The row is kept until its retention ends.';

ALTER TABLE public.bug_reports DROP CONSTRAINT IF EXISTS bug_reports_description_check;
ALTER TABLE public.bug_reports ADD CONSTRAINT bug_reports_description_check
  CHECK (char_length(description) BETWEEN 1 AND 2000);

-- Same as before, without archived reports.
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
    AND b.archived_at IS NULL
  ORDER BY (b.reviewed_at IS NOT NULL), b.created_at DESC
  LIMIT 500;
$function$;

REVOKE ALL ON FUNCTION public.admin_list_bug_reports() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_bug_reports() TO authenticated;

-- Only completed reports can be taken off the list. The audit triggers on both
-- tables record who did it.
CREATE OR REPLACE FUNCTION public.admin_archive_report(p_kind text, p_report_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'admin only' USING ERRCODE = '42501';
  END IF;

  IF p_kind = 'bug' THEN
    UPDATE public.bug_reports AS b
    SET archived_at = coalesce(b.archived_at, now())
    WHERE b.id = p_report_id AND b.reviewed_at IS NOT NULL;
  ELSIF p_kind = 'note' THEN
    UPDATE public.restaurant_note_reports AS r
    SET archived_at = coalesce(r.archived_at, now())
    WHERE r.id = p_report_id AND r.status = 'resolved' AND r.reviewed_at IS NOT NULL;
  ELSE
    RAISE EXCEPTION 'unknown report kind' USING ERRCODE = '22023';
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'completed report not found' USING ERRCODE = 'P0002';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_archive_report(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_archive_report(text, uuid) TO authenticated;

COMMIT;
