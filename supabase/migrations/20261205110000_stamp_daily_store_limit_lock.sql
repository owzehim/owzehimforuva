-- Stamps respect the 3-stores-per-day limit under parallel scans
-- (security audit 2026-12-04, U2-daily-limit-race-stamp-before-claim).
--
-- log-redemption records the stamp before claim_redemption_window, which is
-- where the 3-stores-per-day limit is enforced under a lock. Scans at 4+
-- stores sent at the same moment all passed the unlocked pre-check, all got a
-- stamp, and only then did the 4th claim fail, leaving its stamp in place.
--
-- The order stays as it is (the 2026-12-03 "already visited today" check needs
-- the current check-in not to be recorded yet). Instead, before writing a new
-- stamp, this function takes the same per-member-per-day lock as
-- claim_redemption_window and counts the other stores used today (a check-in
-- or a check-in stamp). At 3 it raises the same 'daily_store_limit' error,
-- which log-redemption already turns into the daily-limit answer.
--
-- Apply DEV first, then production, as this single file plus its ledger row.
-- Same signature and return type: CREATE OR REPLACE keeps the grants
-- (EXECUTE for service_role only). Body is 20261203100000 plus the block
-- marked "Daily store limit".

CREATE OR REPLACE FUNCTION public.record_member_stamp_visit(
  p_user_id uuid,
  p_restaurant_id uuid
)
RETURNS TABLE (
  enabled boolean,
  already_stamped boolean,
  reward_pending boolean,
  cycle_completed boolean,
  current_count integer,
  new_count integer,
  card_cycle integer,
  total_stamps integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
DECLARE
  v_now timestamptz := clock_timestamp();
  v_today date := (clock_timestamp() AT TIME ZONE 'Europe/Amsterdam')::date;
  v_total integer;
  v_prior_count integer;
  v_cycle integer;
  v_today_count integer;
  v_pending boolean;
  v_new_count integer;
  v_store_key text;
  v_other_stores integer;
BEGIN
  IF p_user_id IS NULL OR p_restaurant_id IS NULL THEN
    RAISE EXCEPTION 'user and restaurant are required';
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_user_id::text || ':' || p_restaurant_id::text, 0)
  );

  SELECT GREATEST(1, c.total_stamps)
    INTO v_total
  FROM public.restaurants AS r
  JOIN public.stamp_card_config AS c ON c.restaurant_id = r.id
  WHERE r.id = p_restaurant_id
    AND r.stamp_card_enabled IS TRUE
    AND r.is_archived IS FALSE
  LIMIT 1;

  IF v_total IS NULL THEN
    RETURN QUERY SELECT false, false, false, false, 0, 0, 0, 0;
    RETURN;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.stamp_card_rewards AS reward
    WHERE reward.user_id = p_user_id
      AND reward.restaurant_id = p_restaurant_id
      AND reward.redeemed IS FALSE
      AND (reward.expires_at IS NULL OR reward.expires_at > v_now)
  ) INTO v_pending;

  SELECT count(*)::integer INTO v_prior_count
  FROM public.stamp_card_visits AS visit
  WHERE visit.user_id = p_user_id AND visit.restaurant_id = p_restaurant_id;

  v_cycle := (v_prior_count / v_total) + 1;

  IF v_pending THEN
    RETURN QUERY SELECT true, false, true, true, v_prior_count % v_total, v_prior_count,
      v_cycle - 1, v_total;
    RETURN;
  END IF;

  SELECT count(*)::integer INTO v_today_count
  FROM public.stamp_card_visits AS visit
  WHERE visit.user_id = p_user_id
    AND visit.restaurant_id = p_restaurant_id
    AND visit.added_by_admin IS FALSE
    AND (visit.visited_at AT TIME ZONE 'Europe/Amsterdam')::date =
        (v_now AT TIME ZONE 'Europe/Amsterdam')::date;

  -- Also "already visited": a check-in at this store earlier today counts even
  -- when it gave no stamp (for example while a reward was waiting). Without
  -- this, using the reward and scanning again the same day added a stamp.
  -- The current check-in is not recorded yet when this runs (log-redemption
  -- records the stamp first), so any check-in found is an earlier one.
  IF v_today_count = 0 THEN
    SELECT count(*)::integer INTO v_today_count
    FROM public.redemptions AS redemption
    JOIN public.restaurants AS place ON place.id = p_restaurant_id
    WHERE redemption.user_id = p_user_id
      AND redemption.store_id IN (place.partnership_id, p_restaurant_id::text)
      AND (redemption.redeemed_at AT TIME ZONE 'Europe/Amsterdam')::date =
          (v_now AT TIME ZONE 'Europe/Amsterdam')::date;
  END IF;

  IF v_today_count > 0 THEN
    RETURN QUERY SELECT true, true, false, false, v_prior_count % v_total, v_prior_count,
      v_cycle, v_total;
    RETURN;
  END IF;

  -- Daily store limit: same lock as claim_redemption_window, so parallel scans
  -- at different stores are counted one after another. A store is identified
  -- by its partnership ID (what new QRs send), else by its restaurant ID.
  PERFORM pg_advisory_xact_lock(
    hashtextextended('checkin-day:' || p_user_id::text || ':' || v_today::text, 0)
  );

  SELECT coalesce(place.partnership_id::text, place.id::text)
    INTO v_store_key
  FROM public.restaurants AS place
  WHERE place.id = p_restaurant_id;

  SELECT count(DISTINCT used.store_key)::integer
    INTO v_other_stores
  FROM (
    SELECT coalesce(mapped.partnership_id::text, redemption.store_id) AS store_key
    FROM public.redemptions AS redemption
    LEFT JOIN public.restaurants AS mapped ON mapped.id::text = redemption.store_id
    WHERE redemption.user_id = p_user_id
      AND (redemption.redeemed_at AT TIME ZONE 'Europe/Amsterdam')::date = v_today
    UNION
    SELECT coalesce(place.partnership_id::text, place.id::text)
    FROM public.stamp_card_visits AS visit
    JOIN public.restaurants AS place ON place.id = visit.restaurant_id
    WHERE visit.user_id = p_user_id
      AND visit.added_by_admin IS FALSE
      AND (visit.visited_at AT TIME ZONE 'Europe/Amsterdam')::date = v_today
  ) AS used
  WHERE used.store_key <> v_store_key
    AND used.store_key <> p_restaurant_id::text;

  IF v_other_stores >= 3 THEN
    RAISE EXCEPTION 'daily_store_limit' USING ERRCODE = 'P0001', HINT = 'checkin_daily_store_limit';
  END IF;

  INSERT INTO public.stamp_card_visits (user_id, restaurant_id, visited_at, card_cycle, added_by_admin)
  VALUES (p_user_id, p_restaurant_id, v_now, v_cycle, false);

  v_new_count := v_prior_count + 1;
  IF v_new_count % v_total = 0 THEN
    INSERT INTO public.stamp_card_rewards (user_id, restaurant_id, card_cycle, redeemed)
    VALUES (p_user_id, p_restaurant_id, v_cycle, false)
    ON CONFLICT (user_id, restaurant_id, card_cycle) DO NOTHING;
  END IF;

  RETURN QUERY SELECT true, false, false, (v_new_count % v_total = 0),
    v_new_count % v_total, v_new_count, v_cycle, v_total;
END;
$function$;
