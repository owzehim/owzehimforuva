-- CITS report v5, leftovers of SEC-63 and OPS-19.
BEGIN;

-- SEC-63: the e-mail code exemption belongs to one fixed test account.
-- 'admin' rows had no limit and still gave app access through the token hook.
ALTER TABLE public.login_otp_exempt_users
  DROP CONSTRAINT IF EXISTS login_otp_exempt_users_reason_check;
ALTER TABLE public.login_otp_exempt_users
  ADD CONSTRAINT login_otp_exempt_users_reason_check CHECK (reason = 'test');

CREATE OR REPLACE FUNCTION public.enforce_login_otp_exempt_account()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  -- Same address as DEVICE_CHECK_EXEMPT_TEST_EMAIL in requireVerifiedLogin.ts.
  IF NOT EXISTS (
    SELECT 1 FROM auth.users AS u
    WHERE u.id = NEW.user_id AND lower(u.email) = 'test@uvain.nl'
  ) THEN
    RAISE EXCEPTION 'Only the test account can be exempt from the e-mail code';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.enforce_login_otp_exempt_account() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_login_otp_exempt_account ON public.login_otp_exempt_users;
CREATE TRIGGER enforce_login_otp_exempt_account
  BEFORE INSERT OR UPDATE ON public.login_otp_exempt_users
  FOR EACH ROW EXECUTE FUNCTION public.enforce_login_otp_exempt_account();

-- OPS-19: members never need MAINTAIN (VACUUM, ANALYZE, REINDEX, LOCK).
REVOKE MAINTAIN ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

-- OPS-19: public-assets (logo for e-mails) had no type or size limit.
UPDATE storage.buckets
SET allowed_mime_types = ARRAY['image/png', 'image/webp'],
    file_size_limit = 5242880
WHERE id = 'public-assets';

COMMIT;
