-- Stamp cards: at most one stamp per member, store and day (Amsterdam date),
-- from check-ins (admin-added stamps are separate and not limited here).
--
-- Bug (2026-12-03, production): a member checked in while a reward was waiting
-- (no stamp, by design), used the reward, scanned again the same day and got a
-- stamp, because the daily check only looked for an earlier check-in *stamp*.
-- Now an earlier check-in at the same store that day also counts as already
-- visited. Using a waiting reward on a second scan is still allowed (rewards
-- are not affected by this function's daily check).
--
-- Apply DEV first, then production, as this single file plus its ledger row.
-- Same signature and return type: CREATE OR REPLACE keeps the grants
-- (EXECUTE for service_role only).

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
  v_total integer;
  v_prior_count integer;
  v_cycle integer;
  v_today_count integer;
  v_pending boolean;
  v_new_count integer;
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

