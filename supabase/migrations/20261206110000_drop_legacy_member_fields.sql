-- Drop the exact sign-up fields and the statistics copy built from them
-- (data minimisation, 2026-12-06).
--
-- 20261206100000 turned major / country_of_origin / year_of_birth into
-- faculty / region_of_origin / birth_year_group and kept the old columns until
-- no sign-up from the old form was waiting for e-mail confirmation. None was
-- waiting on 2026-12-06 (DEV and production checked), and the privacy policy
-- already says the original values are deleted after the conversion.
--
-- This migration
--   1. stops the old nightly pg_cron job (production only, created in the
--      dashboard) and drops public.anonymize_expired_members(), which it
--      called. The daily privacy-retention-sync job is the one in use
--      (queue_expired_member_anonymizations); the old function skipped the
--      Sheet sync, the account deletion and the test/admin exceptions;
--   2. rewrites the anonymisation and account-deletion functions without the
--      old columns and without member_analytics_profiles;
--   3. drops member_analytics_profiles (no feature reads it; it kept rows of
--      deleted accounts and showed "Unknown" for every new sign-up), its
--      trigger and its helper functions;
--   4. drops the one-time conversion helpers and trigger from 20261206100000;
--   5. drops members.major, country_of_origin, year_of_birth and year_number.
--
-- Order: Edge Functions that no longer read these columns (same commit) ->
-- backup -> this migration. Apply DEV first, then production.
-- Not reversible: the dropped values exist only in backups taken before.

-- 1. Old nightly job and its function -------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'cron') THEN
    PERFORM cron.unschedule(jobid)
    FROM cron.job
    WHERE command ILIKE '%anonymize_expired_members()%';
  END IF;
END;
$$;

DROP FUNCTION IF EXISTS public.anonymize_expired_members();

-- 2. Functions that named the old columns or the statistics table ---------------
CREATE OR REPLACE FUNCTION public.anonymize_expired_members_for_sheets()
 RETURNS TABLE(anonymized_user_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  CREATE TEMP TABLE IF NOT EXISTS expired_members_for_privacy_job (
    user_id uuid PRIMARY KEY
  ) ON COMMIT DROP;

  TRUNCATE TABLE pg_temp.expired_members_for_privacy_job;

  INSERT INTO pg_temp.expired_members_for_privacy_job (user_id)
  SELECT member.user_id
  FROM public.members AS member
  WHERE member.membership_ended_at IS NOT NULL
    AND member.membership_ended_at < current_date - interval '12 months'
    AND member.identity_anonymized_at IS NULL
    AND coalesce(member.is_test_account, false) IS FALSE
    AND NOT EXISTS (
      SELECT 1 FROM public.admin_roles AS admin_role
      WHERE admin_role.user_id = member.user_id
    );

  -- faculty, region_of_origin and birth_year_group are cleared by the
  -- members_clear_grouped_fields_on_anonymize trigger.
  UPDATE public.members AS member
  SET first_name = NULL,
      last_name = NULL,
      first_name_korean = NULL,
      last_name_korean = NULL,
      "University" = NULL,
      student_number = NULL,
      pending_student_number = NULL,
      education_level = NULL,
      gender = NULL,
      username = NULL,
      profile_image_url = NULL,
      session_token = NULL,
      is_member = false,
      account_status = 'anonymized',
      identity_anonymized_at = now()
  WHERE member.user_id IN (
    SELECT expired.user_id FROM pg_temp.expired_members_for_privacy_job AS expired
  );

  INSERT INTO public.privacy_action_log (action, record_count, details)
  SELECT
    'anonymize_expired_members',
    count(*),
    jsonb_build_object(
      'retention_rule', 'membership_ended_at + 12 months',
      'sheet_sync_required', true,
      'auth_account_deletion_queued', true
    )
  FROM pg_temp.expired_members_for_privacy_job;

  RETURN QUERY
  SELECT expired.user_id FROM pg_temp.expired_members_for_privacy_job AS expired;
END;
$function$;

CREATE OR REPLACE FUNCTION public.queue_expired_member_anonymizations()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  queued_count integer := 0;
  affected_count integer := 0;
  inactive_count integer := 0;
BEGIN
  UPDATE public.members AS member
  SET membership_ended_at = membership_valid_until
  WHERE member.membership_ended_at IS NULL
    AND member.membership_valid_until IS NOT NULL
    AND member.membership_valid_until < current_date - interval '12 months'
    AND member.identity_anonymized_at IS NULL
    AND coalesce(member.is_test_account, false) IS FALSE
    AND NOT EXISTS (
      SELECT 1 FROM public.admin_roles AS admin_role
      WHERE admin_role.user_id = member.user_id
    );

  CREATE TEMP TABLE IF NOT EXISTS gdpr12_expired_member_ids (
    user_id uuid PRIMARY KEY
  ) ON COMMIT DROP;
  TRUNCATE TABLE pg_temp.gdpr12_expired_member_ids;

  INSERT INTO pg_temp.gdpr12_expired_member_ids (user_id)
  SELECT result.anonymized_user_id
  FROM public.anonymize_expired_members_for_sheets() AS result
  WHERE result.anonymized_user_id IS NOT NULL
  ON CONFLICT (user_id) DO NOTHING;

  UPDATE public.members AS member
  SET username = NULL,
      pending_student_number = NULL,
      is_member = false
  WHERE member.user_id IN (
    SELECT expired.user_id FROM pg_temp.gdpr12_expired_member_ids AS expired
  );

  INSERT INTO public.privacy_sheet_sync_queue (
    user_id, delete_auth_user, sync_master_sheet
  )
  SELECT expired.user_id, true, true
  FROM pg_temp.gdpr12_expired_member_ids AS expired
  ON CONFLICT (user_id) DO UPDATE
  SET delete_auth_user = true,
      sync_master_sheet = true,
      lease_until = NULL;
  GET DIAGNOSTICS affected_count = ROW_COUNT;
  queued_count := queued_count + affected_count;

  CREATE TEMP TABLE IF NOT EXISTS gdpr12_inactive_account_ids (
    user_id uuid PRIMARY KEY
  ) ON COMMIT DROP;
  TRUNCATE TABLE pg_temp.gdpr12_inactive_account_ids;

  WITH stale_accounts AS (
    SELECT member.id
    FROM public.members AS member
    JOIN auth.users AS auth_user ON auth_user.id = member.user_id
    WHERE member.is_member IS FALSE
      AND member.membership_valid_until IS NULL
      AND member.membership_ended_at IS NULL
      AND member.identity_anonymized_at IS NULL
      AND member.account_status = 'active'
      AND auth_user.created_at < now() - interval '12 months'
      AND coalesce(member.is_test_account, false) IS FALSE
      AND NOT EXISTS (
        SELECT 1 FROM public.admin_roles AS admin_role
        WHERE admin_role.user_id = member.user_id
      )
    ORDER BY auth_user.created_at, member.id
    FOR UPDATE OF member SKIP LOCKED
  ), scrubbed_accounts AS (
    UPDATE public.members AS member
    SET first_name = NULL,
        last_name = NULL,
        first_name_korean = NULL,
        last_name_korean = NULL,
        "University" = NULL,
        student_number = NULL,
        pending_student_number = NULL,
        education_level = NULL,
        gender = NULL,
        username = NULL,
        profile_image_url = NULL,
        session_token = NULL,
        is_member = false,
        account_status = 'anonymized',
        identity_anonymized_at = now()
    FROM stale_accounts
    WHERE member.id = stale_accounts.id
    RETURNING member.user_id
  )
  INSERT INTO pg_temp.gdpr12_inactive_account_ids (user_id)
  SELECT scrubbed_accounts.user_id
  FROM scrubbed_accounts
  WHERE scrubbed_accounts.user_id IS NOT NULL;

  SELECT count(*)::integer INTO inactive_count
  FROM pg_temp.gdpr12_inactive_account_ids;

  IF inactive_count > 0 THEN
    INSERT INTO public.privacy_action_log (action, record_count, details)
    VALUES (
      'anonymize_inactive_member_accounts',
      inactive_count,
      jsonb_build_object(
        'retention_rule', 'auth.users.created_at + 12 months; no membership dates',
        'auth_account_deletion_queued', true
      )
    );
  END IF;

  INSERT INTO public.privacy_sheet_sync_queue (
    user_id, delete_auth_user, sync_master_sheet
  )
  SELECT DISTINCT inactive.user_id, true, false
  FROM pg_temp.gdpr12_inactive_account_ids AS inactive
  ON CONFLICT (user_id) DO UPDATE
  SET delete_auth_user = true,
      sync_master_sheet = false,
      lease_until = NULL;
  GET DIAGNOSTICS affected_count = ROW_COUNT;
  queued_count := queued_count + affected_count;

  RETURN queued_count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.complete_privacy_sheet_sync(p_user_id uuid, p_success boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  should_delete_auth boolean;
  attempt_count integer;
  affected_count integer;
BEGIN
  SELECT queue.delete_auth_user, queue.attempts
  INTO should_delete_auth, attempt_count
  FROM public.privacy_sheet_sync_queue AS queue
  WHERE queue.user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF NOT coalesce(p_success, false) THEN
    -- FUNC-11: wait longer after each failure (about 1, 2, 4, then 8 days).
    UPDATE public.privacy_sheet_sync_queue
    SET lease_until = NULL,
        next_attempt_at = now()
          + interval '1 day' * least(power(2, greatest(coalesce(attempt_count, 1), 1) - 1), 8)
          - interval '4 hours'
    WHERE user_id = p_user_id;
    RETURN true;
  END IF;

  IF should_delete_auth THEN
    DELETE FROM public.restaurant_notes WHERE user_id = p_user_id;
    UPDATE public.reviews
    SET user_id = NULL,
        comment = NULL
    WHERE user_id = p_user_id;
    UPDATE public.redemptions
    SET user_id = NULL
    WHERE user_id = p_user_id;
    DELETE FROM public.review_prompts WHERE user_id = p_user_id;
    DELETE FROM public.stamp_card_rewards WHERE user_id = p_user_id;
    DELETE FROM public.stamp_card_visits WHERE user_id = p_user_id;
    DELETE FROM public.legal_consent_receipts WHERE user_id = p_user_id;
    DELETE FROM public.login_otp_verified_sessions WHERE user_id = p_user_id;
    DELETE FROM public.login_otp_exempt_users WHERE user_id = p_user_id;
    DELETE FROM public.pending_email_changes
    WHERE old_user_id = p_user_id OR new_user_id = p_user_id;

    DELETE FROM public.members WHERE user_id = p_user_id;
  END IF;

  DELETE FROM public.privacy_sheet_sync_queue WHERE user_id = p_user_id;
  GET DIAGNOSTICS affected_count = ROW_COUNT;
  RETURN affected_count = 1;
END;
$function$;

CREATE OR REPLACE FUNCTION public.finish_privacy_retention_database(p_user_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  should_delete_auth boolean;
  should_sync_sheet boolean;
BEGIN
  SELECT queue.delete_auth_user, queue.sync_master_sheet
  INTO should_delete_auth, should_sync_sheet
  FROM public.privacy_sheet_sync_queue AS queue
  WHERE queue.user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF should_delete_auth THEN
    -- Same database cleanup as complete_privacy_sheet_sync(…, true).
    DELETE FROM public.restaurant_notes WHERE user_id = p_user_id;
    UPDATE public.reviews
    SET user_id = NULL,
        comment = NULL
    WHERE user_id = p_user_id;
    UPDATE public.redemptions
    SET user_id = NULL
    WHERE user_id = p_user_id;
    DELETE FROM public.review_prompts WHERE user_id = p_user_id;
    DELETE FROM public.stamp_card_rewards WHERE user_id = p_user_id;
    DELETE FROM public.stamp_card_visits WHERE user_id = p_user_id;
    DELETE FROM public.legal_consent_receipts WHERE user_id = p_user_id;
    DELETE FROM public.login_otp_verified_sessions WHERE user_id = p_user_id;
    DELETE FROM public.login_otp_exempt_users WHERE user_id = p_user_id;
    DELETE FROM public.pending_email_changes
    WHERE old_user_id = p_user_id OR new_user_id = p_user_id;

    DELETE FROM public.members WHERE user_id = p_user_id;
  END IF;

  IF should_sync_sheet THEN
    -- Database side is done; keep only the Master Sheet step queued.
    UPDATE public.privacy_sheet_sync_queue
    SET delete_auth_user = false,
        database_done = true
    WHERE user_id = p_user_id;
  ELSE
    DELETE FROM public.privacy_sheet_sync_queue WHERE user_id = p_user_id;
  END IF;

  RETURN true;
END;
$function$;

-- 3. Statistics copy ------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_sync_member_analytics_profile ON public.members;
DROP FUNCTION IF EXISTS public.sync_member_analytics_profile();
DROP TABLE IF EXISTS public.member_analytics_profiles;
DROP FUNCTION IF EXISTS public.major_to_faculty(text);
DROP FUNCTION IF EXISTS public.study_stage(text, integer);
DROP FUNCTION IF EXISTS public.country_to_region(text);
DROP FUNCTION IF EXISTS public.birth_year_to_age_group(integer);

-- 4. One-time conversion from 20261206100000 -------------------------------------
DROP TRIGGER IF EXISTS members_derive_grouped_fields ON public.members;
DROP FUNCTION IF EXISTS private.members_derive_grouped_fields();
DROP FUNCTION IF EXISTS private.legacy_major_faculty(text, text);
DROP FUNCTION IF EXISTS private.legacy_country_region(text);
DROP FUNCTION IF EXISTS private.legacy_birth_year_group(integer);

-- 5. Old columns (members_year_number_check goes with year_number) ---------------
ALTER TABLE public.members
  DROP COLUMN IF EXISTS major,
  DROP COLUMN IF EXISTS country_of_origin,
  DROP COLUMN IF EXISTS year_of_birth,
  DROP COLUMN IF EXISTS year_number;
