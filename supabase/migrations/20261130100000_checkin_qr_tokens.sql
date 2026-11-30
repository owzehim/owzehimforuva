-- Check-in QR tokens: each partner store's printed QR carries a random token
-- instead of the store's ID. The server finds the store from the token, so a
-- check-in needs the printed QR, not just the store ID. Admins issue and
-- reissue tokens; reissuing makes the previous QR stop working at once.
--
-- The token is stored as is (not hashed) so admins can copy the QR address
-- again later. It is printed at the store, so it is no more secret than the
-- QR itself; the table is still readable by the server and admin RPCs only.

BEGIN;

CREATE TABLE IF NOT EXISTS public.partnership_checkin_tokens (
  partnership_id text PRIMARY KEY REFERENCES public.partnerships(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE CHECK (token ~ '^[A-Za-z0-9_-]{22}$'),
  issued_at timestamptz NOT NULL DEFAULT now(),
  issued_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  -- First real (non-test) check-in with this token. Once set, the store's old
  -- ID-only QR is refused, because the new QR is evidently in place.
  first_used_at timestamptz,
  last_used_at timestamptz
);

ALTER TABLE public.partnership_checkin_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.partnership_checkin_tokens FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.partnership_checkin_tokens TO service_role;

DROP TRIGGER IF EXISTS audit_admin_changes ON public.partnership_checkin_tokens;
CREATE TRIGGER audit_admin_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.partnership_checkin_tokens
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_action();

-- Admin list: every partner store with its current QR token (if issued).
CREATE OR REPLACE FUNCTION public.admin_list_checkin_qr()
 RETURNS TABLE(
   partnership_id text,
   partnership_name text,
   is_archived boolean,
   token text,
   issued_at timestamptz,
   first_used_at timestamptz,
   last_used_at timestamptz
 )
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF NOT public.is_admin() OR NOT public.is_current_device_session() THEN
    RAISE EXCEPTION 'admin only' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    partnership.id,
    partnership.name,
    coalesce(bool_or(restaurant.is_archived), false),
    checkin.token,
    checkin.issued_at,
    checkin.first_used_at,
    checkin.last_used_at
  FROM public.partnerships AS partnership
  LEFT JOIN public.partnership_checkin_tokens AS checkin
    ON checkin.partnership_id = partnership.id
  LEFT JOIN public.restaurants AS restaurant
    ON restaurant.partnership_id = partnership.id
  GROUP BY partnership.id, partnership.name, checkin.token, checkin.issued_at,
    checkin.first_used_at, checkin.last_used_at
  ORDER BY partnership.name;
END;
$function$;

-- Admin issue / reissue: replaces the store's token and returns the new one.
CREATE OR REPLACE FUNCTION public.admin_issue_checkin_qr(p_partnership_id text)
 RETURNS text
 LANGUAGE plpgsql
 VOLATILE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  new_token text;
BEGIN
  IF NOT public.is_admin() OR NOT public.is_current_device_session() THEN
    RAISE EXCEPTION 'admin only' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.partnerships WHERE id = p_partnership_id) THEN
    RAISE EXCEPTION 'unknown partnership' USING ERRCODE = '22023';
  END IF;

  -- 16 random bytes (128 bits) as URL-safe base64 without padding: 22 chars.
  new_token := translate(rtrim(encode(extensions.gen_random_bytes(16), 'base64'), '='), '+/', '-_');

  INSERT INTO public.partnership_checkin_tokens AS checkin
    (partnership_id, token, issued_at, issued_by, first_used_at, last_used_at)
  VALUES (p_partnership_id, new_token, now(), auth.uid(), NULL, NULL)
  ON CONFLICT (partnership_id) DO UPDATE
    SET token = EXCLUDED.token,
        issued_at = EXCLUDED.issued_at,
        issued_by = EXCLUDED.issued_by,
        first_used_at = NULL,
        last_used_at = NULL;

  RETURN new_token;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_list_checkin_qr() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_list_checkin_qr() TO authenticated;
REVOKE ALL ON FUNCTION public.admin_issue_checkin_qr(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_issue_checkin_qr(text) TO authenticated;

COMMIT;
