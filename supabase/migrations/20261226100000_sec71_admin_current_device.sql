-- SEC-71 (CITS report v5): administrator rights count only on the device that
-- currently holds the account's seat.
--
-- Every admin policy (tables and storage) and every admin function calls
-- public.is_admin(). It checked the role and the verified login, but not the
-- device: after an administrator logged in on a new device, the token of the
-- earlier device kept its admin rights until it expired. The check now sits in
-- is_admin() itself, so new policies and functions get it automatically.
--
-- Unchanged: is_current_device_session() lets through an administrator who has
-- no members row (there is no seat to hold), the same rule as the Edge
-- Functions (hasActiveDeviceSession). is_current_device_session() does not call
-- is_admin(), so there is no recursion.
--
-- Also: an administrator's "reviewed" mark on a flagged check-in is recorded in
-- admin_action_audit like other admin changes (column names only, no values).
-- The daily cleanup and account deletion run as service_role and are skipped
-- by log_admin_action().

BEGIN;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT coalesce((SELECT auth.jwt() ->> 'app_access') = 'true', false)
    AND EXISTS (
      SELECT 1 FROM public.admin_roles AS admin_role
      WHERE admin_role.user_id = (SELECT auth.uid())
    )
    AND public.is_current_device_session();
$function$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;

DROP TRIGGER IF EXISTS audit_admin_changes ON public.checkin_review_decisions;
CREATE TRIGGER audit_admin_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.checkin_review_decisions
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_action();

COMMIT;
