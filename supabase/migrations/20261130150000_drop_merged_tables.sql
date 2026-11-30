-- Table cleanup, part 2 of 2 (part 1: 20261130140000_table_cleanup_and_merge.sql).
-- Apply only after the Edge Functions that use the merged tables are deployed.
--
-- Copies anything the old code wrote between part 1 and the deploy, then drops
-- the eight tables that were merged and the functions that only served them.

BEGIN;

-- Store settings changed through the old tables after part 1 (normally none).
UPDATE public.partnership_private AS p
   SET master_apps_script_url = i.master_apps_script_url,
       partner_apps_script_url = i.partner_apps_script_url,
       partner_sheet_url = i.partner_sheet_url
  FROM public.partnership_integrations AS i
 WHERE i.partnership_id = p.partnership_id
   AND (p.master_apps_script_url, p.partner_apps_script_url, p.partner_sheet_url)
       IS DISTINCT FROM (i.master_apps_script_url, i.partner_apps_script_url, i.partner_sheet_url);

UPDATE public.partnership_private AS p
   SET apps_script_secret = s.secret,
       apps_script_secret_enabled = s.enabled
  FROM public.partnership_apps_script_secrets AS s
 WHERE s.partnership_id = p.partnership_id
   AND s.updated_at > p.updated_at;

-- Sheet rows and return signals queued by the old code.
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

INSERT INTO public.auth_return_signals (kind, token_hash, status, expires_at)
SELECT 'email_confirmation', token_hash, status, expires_at FROM public.email_confirmation_return_signals
ON CONFLICT DO NOTHING;
INSERT INTO public.auth_return_signals (kind, token_hash, status, expires_at)
SELECT 'password_reset', token_hash, NULL, expires_at FROM public.password_reset_return_signals
ON CONFLICT DO NOTHING;

DROP TABLE public.partnership_integrations;
DROP TABLE public.partnership_apps_script_secrets;
DROP TABLE public.partnership_checkin_tokens;
DROP TABLE public.checkin_sheet_queue;
DROP TABLE public.review_sheet_queue;
DROP TABLE public.reward_claim_sheet_queue;
DROP TABLE public.email_confirmation_return_signals;
DROP TABLE public.password_reset_return_signals;

DROP FUNCTION IF EXISTS public.create_partnership_apps_script_secret();
DROP FUNCTION IF EXISTS public.create_partnership_checkin_token();
DROP FUNCTION IF EXISTS public.touch_partnership_apps_script_secret();

COMMIT;
