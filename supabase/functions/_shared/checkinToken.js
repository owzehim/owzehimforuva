// Check-in QR tokens (see migration 20261130100000_checkin_qr_tokens.sql).
// A printed store QR carries a random 22-character token; the server finds the
// store from it. Older QRs carry only the store ID and are accepted during the
// switch-over, until the store's new QR has been used once or the switch-over
// is ended for every store with CHECKIN_ALLOW_STORE_ID_QR=false.

export const CHECKIN_TOKEN_PATTERN = /^[A-Za-z0-9_-]{22}$/

const MAX_STORE_ID_LENGTH = 200

/**
 * Reads the check-in request body: a QR token, a legacy store ID, or nothing usable.
 * @param {unknown} body
 * @returns {{ checkinToken?: string, storeId?: string } | null}
 */
export function readCheckinRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null

  if (body.checkinToken !== undefined) {
    return typeof body.checkinToken === 'string' && CHECKIN_TOKEN_PATTERN.test(body.checkinToken)
      ? { checkinToken: body.checkinToken }
      : null
  }

  if (typeof body.storeId === 'string') {
    const storeId = body.storeId.trim()
    if (storeId && storeId.length <= MAX_STORE_ID_LENGTH) return { storeId }
  }

  return null
}

/**
 * Whether an ID-only (old) QR may still check in at this store.
 * `tokenRow` is the store's partnership_checkin_tokens row, or null.
 */
export function legacyStoreIdAllowed(envValue, tokenRow) {
  if (String(envValue ?? '').trim().toLowerCase() === 'false') return false
  if (tokenRow?.first_used_at) return false
  return true
}
