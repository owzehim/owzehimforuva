-- Table cleanup, part 1 of 2 (part 2: 20261130150000_drop_merged_tables.sql).
--
-- Removes objects nothing uses any more and creates three merged tables:
--   partnership_private  <- partnership_integrations + partnership_apps_script_secrets
--                           + partnership_checkin_tokens   (one server-only row per store)
--   sheet_queue          <- checkin_sheet_queue + review_sheet_queue + reward_claim_sheet_queue
--   auth_return_signals  <- email_confirmation_return_signals + password_reset_return_signals
-- Data is copied here; the old tables stay until part 2 so the Edge Functions
-- still running the old code keep working until the new code is deployed.
--
-- Order on production: merge the app PR, apply this file, deploy the Edge
-- Functions from main, then apply part 2.

BEGIN;

-- Guards: the objects removed below must really be empty.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.restaurant_comments) THEN
    RAISE EXCEPTION 'restaurant_comments is not empty; review before dropping';
  END IF;
  IF EXISTS (SELECT 1 FROM public.restaurant_comment_reports) THEN
    RAISE EXCEPTION 'restaurant_comment_reports is not empty; review before dropping';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.partnerships
    WHERE nullif(btrim(master_apps_script_url), '') IS NOT NULL
       OR nullif(btrim(partner_apps_script_url), '') IS NOT NULL
       OR nullif(btrim(partner_sheet_url), '') IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'partnerships still holds legacy Apps Script addresses; move them first';
  END IF;
END
$$;

-- ── 1. Unused views ─────────────────────────────────────────────────────────
-- Partner insight views (retired Google aggregate reporting) and an unused
-- private audit view; the comment view goes with the comment feature.
DROP VIEW IF EXISTS public.partner_monthly_insights_owner_view;
DROP VIEW IF EXISTS public.partner_monthly_insights_view;
DROP VIEW IF EXISTS public.partner_operations_owner_view;
DROP VIEW IF EXISTS public.partner_operations_view;
DROP VIEW IF EXISTS private.admin_member_scan_audit;
DROP VIEW IF EXISTS public.restaurant_comments_safe;

-- ── 2. Retired comment feature (SEC-66, 2026-11-11) ─────────────────────────
-- The privacy jobs still deleted a member's comments; remove only that line.
-- The fingerprint check stops the migration if either function differs from
-- the reviewed version (line endings ignored).
DO $$
DECLARE
  target record;
  definition text;
  updated text;
BEGIN
  FOR target IN
    SELECT * FROM (VALUES
      ('public.complete_privacy_sheet_sync(uuid, boolean)'::regprocedure, 'a6f214d16309574b8a1a655f34270e57'),
      ('public.finish_privacy_retention_database(uuid)'::regprocedure, 'a44fcea1e5f51a3a4c5cccd0f8a24eb6')
    ) AS t(fn, expected_md5)
  LOOP
    definition := pg_get_functiondef(target.fn);
    IF md5(replace(definition, E'\r', '')) <> target.expected_md5 THEN
      RAISE EXCEPTION '% differs from the reviewed version', target.fn;
    END IF;
    updated := regexp_replace(
      definition,
      E'[ \\t]*DELETE FROM public\\.restaurant_comments WHERE user_id = p_user_id;\\r?\\n',
      ''
    );
    IF updated = definition OR updated ~ 'restaurant_comments' THEN
      RAISE EXCEPTION 'could not remove the comment cleanup from %', target.fn;
    END IF;
    EXECUTE updated;
  END LOOP;
END
$$;

DROP TABLE public.restaurant_comment_reports;
DROP TABLE public.restaurant_comments;
DROP FUNCTION IF EXISTS public.prepare_restaurant_comment();
-- Only the comment reports used it; note reports keep set_report_submission_metadata.
DROP FUNCTION IF EXISTS public.set_report_reviewed_metadata();

-- ── 3. Legacy Apps Script columns on partnerships (empty, see guard) ────────
ALTER TABLE public.partnerships
  DROP COLUMN IF EXISTS master_apps_script_url,
  DROP COLUMN IF EXISTS partner_apps_script_url,
  DROP COLUMN IF EXISTS partner_sheet_url;

-- ── 4. partnership_private: one server-only row per store ───────────────────
-- partnerships stays readable by members (id and name only); everything that
-- must never reach a browser lives here.
CREATE TABLE public.partnership_private (
  partnership_id text PRIMARY KEY REFERENCES public.partnerships(id) ON DELETE CASCADE,
  -- Google Sheet connections (was partnership_integrations)
  master_apps_script_url text,
  partner_apps_script_url text,
  partner_sheet_url text,
  -- Partner Apps Script secret, SEC-58 (was partnership_apps_script_secrets)
  apps_script_secret text NOT NULL DEFAULT encode(extensions.gen_random_bytes(32), 'hex')
    CHECK (length(apps_script_secret) >= 32),
  apps_script_secret_enabled boolean NOT NULL DEFAULT false,
  -- Store check-in QR (was partnership_checkin_tokens)
  checkin_token text NOT NULL UNIQUE
    DEFAULT translate(rtrim(encode(extensions.gen_random_bytes(16), 'base64'), '='), '+/', '-_')
    CHECK (checkin_token ~ '^[A-Za-z0-9_-]{22}$'),
  checkin_qr_url text GENERATED ALWAYS AS ('https://app.uva-in.nl/scan?t=' || checkin_token) STORED,
  checkin_token_issued_at timestamptz NOT NULL DEFAULT now(),
  checkin_token_issued_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  checkin_first_used_at timestamptz,
  checkin_last_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.partnership_private IS
  'Server-only settings per store: Sheet addresses, partner Apps Script secret, check-in QR. Put checkin_qr_url in a static QR. checkin_first_used_at set = new QR in use, old ID-only QR refused at that store. Reissue QR: select public.reissue_checkin_qr(''<partnership id>'');';

ALTER TABLE public.partnership_private ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.partnership_private FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.partnership_private TO service_role;

INSERT INTO public.partnership_private (
  partnership_id,
  master_apps_script_url, partner_apps_script_url, partner_sheet_url,
  apps_script_secret, apps_script_secret_enabled,
  checkin_token, checkin_token_issued_at, checkin_token_issued_by,
  checkin_first_used_at, checkin_last_used_at,
  created_at, updated_at
)
SELECT
  p.id,
  i.master_apps_script_url, i.partner_apps_script_url, i.partner_sheet_url,
  coalesce(s.secret, encode(extensions.gen_random_bytes(32), 'hex')),
  coalesce(s.enabled, false),
  coalesce(t.token, translate(rtrim(encode(extensions.gen_random_bytes(16), 'base64'), '='), '+/', '-_')),
  coalesce(t.issued_at, now()),
  t.issued_by,
  t.first_used_at,
  t.last_used_at,
  coalesce(s.created_at, now()),
  coalesce(s.updated_at, now())
FROM public.partnerships AS p
LEFT JOIN public.partnership_integrations AS i ON i.partnership_id = p.id
LEFT JOIN public.partnership_apps_script_secrets AS s ON s.partnership_id = p.id
LEFT JOIN public.partnership_checkin_tokens AS t ON t.partnership_id = p.id;

CREATE OR REPLACE FUNCTION public.touch_partnership_private()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

CREATE TRIGGER touch_updated_at
  BEFORE UPDATE ON public.partnership_private
  FOR EACH ROW EXECUTE FUNCTION public.touch_partnership_private();

CREATE TRIGGER audit_admin_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.partnership_private
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_action();

-- Every new store gets its row (secret and QR token from the defaults).
CREATE OR REPLACE FUNCTION public.create_partnership_private()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  INSERT INTO public.partnership_private (partnership_id)
  VALUES (NEW.id)
  ON CONFLICT (partnership_id) DO NOTHING;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.touch_partnership_private() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_partnership_private() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS create_apps_script_secret ON public.partnerships;
DROP TRIGGER IF EXISTS create_checkin_token ON public.partnerships;
CREATE TRIGGER create_partnership_private
  AFTER INSERT ON public.partnerships
  FOR EACH ROW EXECUTE FUNCTION public.create_partnership_private();

-- Reissue a store's check-in QR from the SQL Editor (dashboard only).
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

  INSERT INTO public.partnership_private AS private_row (partnership_id, checkin_token)
  VALUES (p_partnership_id, new_token)
  ON CONFLICT (partnership_id) DO UPDATE
    SET checkin_token = EXCLUDED.checkin_token,
        checkin_token_issued_at = now(),
        checkin_token_issued_by = NULL,
        checkin_first_used_at = NULL,
        checkin_last_used_at = NULL;

  RETURN 'https://app.uva-in.nl/scan?t=' || new_token;
END;
$function$;

REVOKE ALL ON FUNCTION public.reissue_checkin_qr(text) FROM PUBLIC, anon, authenticated;

-- FUNC-12 warning, now from the merged table (same result, names only).
CREATE OR REPLACE FUNCTION public.admin_partner_sheet_link_issues()
 RETURNS TABLE(partnership_id text, partnership_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT partnership.id, partnership.name
  FROM public.partnerships AS partnership
  JOIN public.partnership_private AS private_row
    ON private_row.partnership_id = partnership.id
  WHERE public.is_admin()
    AND nullif(btrim(private_row.partner_apps_script_url), '') IS NOT NULL
    AND private_row.apps_script_secret_enabled IS NOT TRUE
  ORDER BY partnership.name;
$function$;

REVOKE ALL ON FUNCTION public.admin_partner_sheet_link_issues() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_partner_sheet_link_issues() TO authenticated;

-- ── 5. sheet_queue: one Google Sheets retry queue ───────────────────────────
-- kind = 'checkin' | 'review' | 'reward_claim'. queue_key keeps one row per
-- check-in (or reward) and Sheet, like the old UNIQUE constraints did.
CREATE TABLE public.sheet_queue (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('checkin', 'review', 'reward_claim')),
  target text NOT NULL CHECK (target IN ('master', 'partner')),
  store_id text NOT NULL CHECK (char_length(store_id) BETWEEN 1 AND 200),
  redemption_id bigint NOT NULL REFERENCES public.redemptions(id) ON DELETE CASCADE,
  reward_id uuid REFERENCES public.stamp_card_rewards(id) ON DELETE CASCADE,
  claimed_at timestamptz,
  stamp_status text NOT NULL DEFAULT '' CHECK (char_length(stamp_status) <= 40),
  stamp_progress text NOT NULL DEFAULT '' CHECK (char_length(stamp_progress) <= 20),
  stamp_card_claimed_after_scan boolean NOT NULL DEFAULT false,
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_error text CHECK (last_error IS NULL OR char_length(last_error) <= 60),
  created_at timestamptz NOT NULL DEFAULT now(),
  queue_key text GENERATED ALWAYS AS (
    kind || ':' || target || ':' || coalesce(reward_id::text, redemption_id::text)
  ) STORED UNIQUE,
  CHECK (kind <> 'reward_claim' OR (reward_id IS NOT NULL AND claimed_at IS NOT NULL))
);

CREATE INDEX sheet_queue_due_idx ON public.sheet_queue (kind, next_attempt_at);
CREATE INDEX sheet_queue_redemption_idx ON public.sheet_queue (redemption_id);

ALTER TABLE public.sheet_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.sheet_queue FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.sheet_queue TO service_role;

INSERT INTO public.sheet_queue (kind, target, store_id, redemption_id, stamp_status, stamp_progress,
  stamp_card_claimed_after_scan, attempts, next_attempt_at, last_error, created_at)
SELECT 'checkin', target, store_id, redemption_id, stamp_status, stamp_progress,
  stamp_card_claimed_after_scan, attempts, next_attempt_at, last_error, created_at
FROM public.checkin_sheet_queue
ON CONFLICT (queue_key) DO NOTHING;

INSERT INTO public.sheet_queue (kind, target, store_id, redemption_id, attempts, next_attempt_at, last_error, created_at)
SELECT 'review', target, store_id, redemption_id, attempts, next_attempt_at, last_error, created_at
FROM public.review_sheet_queue
ON CONFLICT (queue_key) DO NOTHING;

INSERT INTO public.sheet_queue (kind, target, store_id, redemption_id, reward_id, claimed_at, attempts, next_attempt_at, last_error, created_at)
SELECT 'reward_claim', q.target, q.store_id, q.redemption_id, q.reward_id, q.claimed_at, q.attempts, q.next_attempt_at, q.last_error, q.created_at
FROM public.reward_claim_sheet_queue AS q
WHERE EXISTS (SELECT 1 FROM public.redemptions AS r WHERE r.id = q.redemption_id)
ON CONFLICT (queue_key) DO NOTHING;

-- ── 6. auth_return_signals: short-lived "you can go back to the app" flags ──
CREATE TABLE public.auth_return_signals (
  kind text NOT NULL CHECK (kind IN ('email_confirmation', 'password_reset')),
  token_hash text NOT NULL CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  status text CHECK (status IS NULL OR status IN ('success', 'error', 'registration_error', 'email_change_error')),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (kind, token_hash),
  CHECK (kind <> 'email_confirmation' OR status IS NOT NULL)
);

CREATE INDEX auth_return_signals_expiry_idx ON public.auth_return_signals (expires_at);

ALTER TABLE public.auth_return_signals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.auth_return_signals FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.auth_return_signals TO service_role;

INSERT INTO public.auth_return_signals (kind, token_hash, status, expires_at)
SELECT 'email_confirmation', token_hash, status, expires_at FROM public.email_confirmation_return_signals
ON CONFLICT DO NOTHING;
INSERT INTO public.auth_return_signals (kind, token_hash, status, expires_at)
SELECT 'password_reset', token_hash, NULL, expires_at FROM public.password_reset_return_signals
ON CONFLICT DO NOTHING;

COMMIT;
