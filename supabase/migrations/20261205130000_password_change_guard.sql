-- Password changes need a session that proved email control
-- (security audit 2026-12-04, U1-password-only-session-password-change-lockout).
--
-- Anyone who knows a member's password can get a password-only Auth session
-- straight from Supabase Auth (no email code, no app_access) and call
-- PUT /auth/v1/user to change the password, locking the member out. Supabase
-- has no setting or hook that checks the app's email-code step there.
--
-- Now a password change through Supabase Auth needs a one-time permission that
-- only the allow-password-change Edge Function grants, and only to
--   * a full app login (app_access + the active device session): Settings, or
--   * an email-link session (password-reset link): the reset page.
-- The trigger takes (deletes) the permission; without one the change fails.
--
-- Scope: only updates made by Supabase Auth (session_user supabase_auth_admin)
-- that really change encrypted_password. Setting a first password, new
-- accounts (INSERT), and SQL run by the project owner are not affected. A
-- password reset from the Supabase dashboard goes through Auth and needs a
-- permission row first (insert one into public.password_change_grants).
--
-- Apply DEV first, then production, as this single file plus its ledger row.

CREATE TABLE IF NOT EXISTS public.password_change_grants (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

ALTER TABLE public.password_change_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.password_change_grants FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.password_change_grants TO service_role;

CREATE OR REPLACE FUNCTION public.guard_auth_password_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_allowed boolean;
BEGIN
  IF NEW.encrypted_password IS NOT DISTINCT FROM OLD.encrypted_password
     OR coalesce(OLD.encrypted_password, '') = ''
     OR session_user IS DISTINCT FROM 'supabase_auth_admin' THEN
    RETURN NEW;
  END IF;

  WITH taken AS (
    DELETE FROM public.password_change_grants AS grant_row
    WHERE grant_row.user_id = NEW.id
    RETURNING grant_row.expires_at
  )
  SELECT coalesce(bool_or(taken.expires_at > now()), false) INTO v_allowed FROM taken;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'password change requires a verified session'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.guard_auth_password_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_password_change ON auth.users;
CREATE TRIGGER guard_password_change
  BEFORE UPDATE OF encrypted_password ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.guard_auth_password_change();
