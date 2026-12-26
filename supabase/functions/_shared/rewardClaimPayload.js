// PERF-04: pure helpers for reward-claim Sheet rows (tested with node --test).

// After this many failed attempts (about a day with the backoff below) the
// retry job reports failure, so the workflow opens a GitHub issue.
export const REWARD_CLAIM_ALERT_ATTEMPTS = 8

// FUNC-14: after this many failed attempts (about three weeks after the alert)
// the row is marked as given up and no longer retried.
export const SHEET_RETRY_MAX_ATTEMPTS = 30

const FIFTEEN_MINUTES = 15 * 60 * 1000
const ONE_DAY = 24 * 60 * 60 * 1000

/** 15 min, 30 min, 1 h, 2 h ... capped at one day. */
export function nextAttemptDelayMs(attempts) {
  const step = Math.max(1, Number(attempts) || 1)
  return Math.min(FIFTEEN_MINUTES * 2 ** (step - 1), ONE_DAY)
}

export function buildRewardClaimPayloads({ storeId, sheetName, redemptionId, claimedAt }) {
  const date = claimedAt.toLocaleDateString('en-GB', { timeZone: 'Europe/Amsterdam' })
  // Both sheets keep the claim date only (GDPR-20 for partners; Master v13
  // dropped the time column on 2026-12-06).
  const master = {
    type: 'stamp_claim',
    partnership_id: storeId,
    sheet_name: sheetName,
    redemption_id: String(redemptionId),
    stamp_status: 'claimed',
    claimed_at_date: date,
  }
  const partner = { ...master }
  return { master, partner }
}
