// Check-in QR codes. New store QRs carry a random token (`?t=`); the server
// finds the store from it. Old QRs carry the store ID (`?store_id=` or
// `store:<id>`) and keep working during the switch-over.
// The token format matches supabase/functions/_shared/checkinToken.js.

export const CHECKIN_TOKEN_PATTERN = /^[A-Za-z0-9_-]{22}$/

/**
 * @param {unknown} rawValue scanned QR text
 * @returns {{ checkinToken: string } | { storeId: string } | null}
 */
export function parseCheckinQr(rawValue) {
  if (typeof rawValue !== 'string') return null
  const value = rawValue.trim()
  if (!value) return null

  // Checked before URL parsing: `new URL('store:x')` succeeds as a URL with
  // the scheme "store:", so it would otherwise never reach this branch.
  if (value.startsWith('store:')) {
    const storeId = value.slice('store:'.length).trim()
    return storeId ? { storeId } : null
  }

  let url = null
  try {
    url = new URL(value)
  } catch {
    return null
  }

  const token = url.searchParams.get('t')
  if (token !== null) {
    return CHECKIN_TOKEN_PATTERN.test(token) ? { checkinToken: token } : null
  }
  const storeId = url.searchParams.get('store_id')?.trim()
  return storeId ? { storeId } : null
}

/** The address to put in a store's printed QR (for example with QR Monkey). */
export function buildCheckinQrUrl(origin, token) {
  if (typeof token !== 'string' || !CHECKIN_TOKEN_PATTERN.test(token)) return ''
  const base = String(origin || '').replace(/\/+$/, '')
  return `${base}/scan?t=${token}`
}
