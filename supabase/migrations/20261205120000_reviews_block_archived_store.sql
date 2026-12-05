-- Reviews: an archived (partnership ended) store cannot get new reviews
-- (security audit 2026-12-04, C-review-archived-partner-server-gap).
--
-- The app hides the review form for archived stores and createReview checks
-- restaurants.is_archived in the browser, but members have INSERT on
-- public.reviews, so a direct insert skipped that check. The rule now also
-- lives in the review trigger. A store counts as archived when every place
-- linked to it (by partnership ID, or a legacy restaurant ID) is archived.
--
-- Apply DEV first, then production, as this single file plus its ledger row.
-- Same signature: CREATE OR REPLACE keeps the trigger and grants. Body is the
-- production function (baseline 20261113) plus the block marked "Archived".

CREATE OR REPLACE FUNCTION public.enforce_daily_review_limit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_redemption record;
  v_member record;
  v_visit_day date;
BEGIN
  IF NEW.user_id IS DISTINCT FROM (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'review must belong to the current member';
  END IF;

  SELECT d.user_id, d.store_id, d.redeemed_at
    INTO v_redemption
  FROM public.redemptions AS d
  WHERE d.id = NEW.redemption_id;

  IF NOT FOUND
     OR v_redemption.user_id IS DISTINCT FROM NEW.user_id
     OR v_redemption.store_id IS DISTINCT FROM NEW.store_id
     OR v_redemption.redeemed_at IS NULL
     OR v_redemption.redeemed_at > now() THEN
    RAISE EXCEPTION 'review must match a valid visit';
  END IF;

  -- Archived: no new reviews once every place of this store is archived.
  IF EXISTS (
       SELECT 1 FROM public.restaurants AS place
       WHERE (place.partnership_id = NEW.store_id OR place.id::text = NEW.store_id)
         AND place.is_archived IS TRUE
     )
     AND NOT EXISTS (
       SELECT 1 FROM public.restaurants AS place
       WHERE (place.partnership_id = NEW.store_id OR place.id::text = NEW.store_id)
         AND place.is_archived IS NOT TRUE
     ) THEN
    RAISE EXCEPTION 'reviews are closed for an archived store';
  END IF;

  SELECT m.is_member, m.membership_valid_until,
         m.account_status, m.identity_anonymized_at
    INTO v_member
  FROM public.members AS m
  WHERE m.user_id = NEW.user_id;

  IF v_member.is_member IS NOT TRUE
     OR v_member.membership_valid_until IS NULL
     OR v_member.membership_valid_until < (now() AT TIME ZONE 'Europe/Amsterdam')::date
     OR v_member.account_status IS DISTINCT FROM 'active'
     OR v_member.identity_anonymized_at IS NOT NULL THEN
    RAISE EXCEPTION 'only active members can review a visit';
  END IF;

  v_visit_day := (v_redemption.redeemed_at AT TIME ZONE 'Europe/Amsterdam')::date;
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      NEW.user_id::text || ':' || NEW.store_id || ':' || v_visit_day::text,
      0
    )
  );

  IF EXISTS (
    SELECT 1
    FROM public.reviews AS existing_review
    JOIN public.redemptions AS existing_visit
      ON existing_visit.id = existing_review.redemption_id
    WHERE existing_review.user_id = NEW.user_id
      AND existing_review.store_id = NEW.store_id
      AND (existing_visit.redeemed_at AT TIME ZONE 'Europe/Amsterdam')::date = v_visit_day
  ) THEN
    RAISE EXCEPTION 'one review per restaurant per visit day';
  END IF;

  RETURN NEW;
END;
$function$;
