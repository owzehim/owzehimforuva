// Check-in QR tokens (see migration 20261130100000_checkin_qr_tokens.sql).
// A printed store QR carries a random 22-character token; the server finds the
// store from it. Older QRs carried only the store ID; since SEC-69
// (2026-12-03) the server refuses them and asks for the new QR.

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

