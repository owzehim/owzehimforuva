-- Reviews: the server sets created_at (security audit 2026-12-04,
-- U4-reviews-client-created-at).
--
-- Members have INSERT on public.reviews, and nothing set created_at, so a
-- member could choose it. created_at decides whether a review's tags survive a
-- criteria reset and is sent to the partner/master Sheets as submitted_at.
--
-- Reuse the SEC-28 trigger already on restaurant_notes / restaurant_comments:
-- INSERT gets statement_timestamp(), UPDATE keeps the old value (the only
-- update is the service-role comment edit in sync-to-sheets).
-- The "a_" name makes it fire before enforce_daily_review_limit (triggers
-- fire in name order).
--
-- Apply DEV first, then production, as this single file plus its ledger row.

DROP TRIGGER IF EXISTS a_force_server_created_at ON public.reviews;
CREATE TRIGGER a_force_server_created_at
  BEFORE INSERT OR UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.force_user_content_created_at();
