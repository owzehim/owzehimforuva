-- Check-in QR tokens are managed in the Supabase dashboard only, not in the
-- app's admin page (follow-up to 20261130100000_checkin_qr_tokens.sql).
--
-- * Every partnership gets a token automatically (now and when one is added).
-- * Table Editor → partnership_checkin_tokens shows each store's QR address
--   (qr_url) to paste into a static QR maker, and whether the new QR is in use.
-- * Reissue (stops the printed QR at once), in the SQL Editor:
--     select public.reissue_checkin_qr('<partnership id>');
--   or delete the row and insert one with only partnership_id filled in.
-- * The app's admin RPCs are removed; members and visitors still have no
--   access to the table at all.

BEGIN;

DROP FUNCTION IF EXISTS public.admin_list_checkin_qr();
DROP FUNCTION IF EXISTS public.admin_issue_checkin_qr(text);

-- 16 random bytes (128 bits) as URL-safe base64 without padding: 22 chars.
ALTER TABLE public.partnership_checkin_tokens
  ALTER COLUMN token SET DEFAULT
    translate(rtrim(encode(extensions.gen_random_bytes(16), 'base64'), '='), '+/', '-_');

-- The address to put in the printed QR. The production app address is used
-- on every project; on DEV, scan it with the in-app scanner (the app reads
-- only the token, not the host).
ALTER TABLE public.partnership_checkin_tokens
  ADD COLUMN IF NOT EXISTS qr_url text
    GENERATED ALWAYS AS ('https://app.uva-in.nl/scan?t=' || token) STORED;

COMMENT ON TABLE public.partnership_checkin_tokens IS
  'Store check-in QR tokens. Put qr_url in a static QR. first_used_at set = new QR in use, old ID-only QR refused at that store. Reissue: select public.reissue_checkin_qr(''<partnership id>'');';

-- Reissue a store's token from the SQL Editor (dashboard only).
CREATE OR REPLACE FUNCTION public.reissue_checkin_qr(p_partnership_id text)
 RETURNS text
 LANGUAGE plpgsql
 VOLATILE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  new_token text := translate(rtrim(encode(extensions.gen_random_bytes(16), 'base64'), '='), '+/', '-_');
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.partnerships WHERE id = p_partnership_id) THEN
    RAISE EXCEPTION 'unknown partnership: %', p_partnership_id USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.partnership_checkin_tokens AS checkin
    (partnership_id, token, issued_at, issued_by, first_used_at, last_used_at)
  VALUES (p_partnership_id, new_token, now(), NULL, NULL, NULL)
  ON CONFLICT (partnership_id) DO UPDATE
    SET token = EXCLUDED.token,
        issued_at = EXCLUDED.issued_at,
        issued_by = NULL,
        first_used_at = NULL,
        last_used_at = NULL;

  RETURN 'https://app.uva-in.nl/scan?t=' || new_token;
END;
$function$;

REVOKE ALL ON FUNCTION public.reissue_checkin_qr(text) FROM PUBLIC, anon, authenticated;

-- Every new partnership gets a token.
CREATE OR REPLACE FUNCTION public.create_partnership_checkin_token()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  INSERT INTO public.partnership_checkin_tokens (partnership_id)
  VALUES (NEW.id)
  ON CONFLICT (partnership_id) DO NOTHING;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_partnership_checkin_token() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS create_checkin_token ON public.partnerships;
CREATE TRIGGER create_checkin_token
  AFTER INSERT ON public.partnerships
  FOR EACH ROW EXECUTE FUNCTION public.create_partnership_checkin_token();

-- Existing partnerships.
INSERT INTO public.partnership_checkin_tokens (partnership_id)
SELECT p.id FROM public.partnerships AS p
ON CONFLICT (partnership_id) DO NOTHING;

-- Still server-only: no client role may touch the table.
REVOKE ALL ON TABLE public.partnership_checkin_tokens FROM PUBLIC, anon, authenticated;

COMMIT;
