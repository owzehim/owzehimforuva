// PERF-04: pure helpers for check-in Sheet rows (tested with node --test).
// Used by log-redemption for the first send and by the retry job, so a
// re-sent row is built exactly like the original one.
import { sheetText } from './sheetText.js'

export function formatStampStatus(stampResult) {
  if (!stampResult?.enabled) return ''
  if (stampResult.rewardPending) return 'reward pending'
  if (stampResult.cycleCompleted) return 'ready to claim'
  if (stampResult.alreadyStamped) return 'already stamped today'
  return ''
}

export function formatStampProgress(stampResult) {
  if (!stampResult?.enabled) return ''
  const totalStamps = Math.max(1, Number(stampResult.totalStamps || 10))
  // record_member_stamp_visit returns new_count as the member's visits at
  // this place over all cards (e.g. 21 on the 5th card of 5 stamps). The
  // Sheet shows the current card only, so take the remainder.
  const total = Number(stampResult.newCount ?? stampResult.currentCount ?? 0)
  const count = stampResult.rewardPending || stampResult.cycleCompleted
    ? totalStamps
    : (Number.isFinite(total) ? total : 0) % totalStamps
  return `${Math.max(0, count)}/${totalStamps}`
}

/** Stamp columns as stored in the retry queue (no personal data). */
export function stampColumns(stampResult) {
  return {
    stamp_status: formatStampStatus(stampResult),
    stamp_progress: formatStampProgress(stampResult),
    stamp_card_claimed_after_scan: stampResult?.claimedAfterScan === true,
  }
}

// GDPR-14 (option A): the Master sheet sits in a Google account without a
// data processing agreement, so it gets no names, student numbers, study
// fields or demographics. The member is identified only by the account ID
// (user_id, a random UUID), which the privacy jobs use to anonymize rows.
// Master v13 (2026-12-06): no membership status or dates either; the sheet
// deletes rows 12 months after the scan date instead.
export function buildCheckinMasterPayload({ storeId, partnership, redemptionId, redeemedAt, userId, stamp }) {
  const date = redeemedAt.toLocaleDateString('en-GB', { timeZone: 'Europe/Amsterdam' })
  const time = redeemedAt.toLocaleTimeString('en-GB', {
    timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit',
  })
  return {
    type: 'master', date, time, redemption_id: String(redemptionId),
    restaurant_id: storeId, place_name: sheetText(partnership?.name || storeId, 160), user_id: userId,
    stamp_status: stamp.stamp_status, stamp_progress: stamp.stamp_progress,
    stamp_card_progress: stamp.stamp_progress,
    stamp_card_claimed_after_scan: stamp.stamp_card_claimed_after_scan ? 'Yes' : 'No',
  }
}

export function buildCheckinPartnerPayload({ storeId, partnership, redemptionId, redeemedAt, stamp }) {
  const date = redeemedAt.toLocaleDateString('en-GB', { timeZone: 'Europe/Amsterdam' })
  return {
    type: 'store', partnership_id: storeId,
    sheet_name: sheetText(partnership?.sheet_name || partnership?.name || storeId, 160),
    date, redemption_id: String(redemptionId), place_name: sheetText(partnership?.name || storeId, 160),
    stamp_status: stamp.stamp_status, stamp_progress: stamp.stamp_progress,
    stamp_card_progress: stamp.stamp_progress,
    stamp_card_claimed_after_scan: stamp.stamp_card_claimed_after_scan ? 'Yes' : 'No',
  }
}
