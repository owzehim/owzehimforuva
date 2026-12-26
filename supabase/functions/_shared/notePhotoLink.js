// SEC-56: photo links for note authors that carry no user ID and no storage
// path. A link names the note (which the app already knows), an expiry time
// and a signature only this server can make.
export const NOTE_PHOTO_TTL_SECONDS = 60 * 60

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const SIGNATURE_PATTERN = /^[0-9a-f]{64}$/
const encoder = new TextEncoder()

/** @param {string} secret @param {KeyUsage} usage */
function importKey(secret, usage) {
  if (typeof secret !== 'string' || secret.length < 32) throw new Error('Photo link key is missing')
  // The prefix keeps this signature apart from any other use of the same key.
  return crypto.subtle.importKey(
    'raw', encoder.encode(`uvain-note-photo-v1|${secret}`), { name: 'HMAC', hash: 'SHA-256' }, false, [usage],
  )
}

/** @param {string} noteId @param {number} expires */
const message = (noteId, expires) => encoder.encode(`${noteId}|${expires}`)

/** @param {string} baseUrl @param {string} noteId @param {string} secret @param {number} [now] */
export async function createNotePhotoLink(baseUrl, noteId, secret, now = Date.now()) {
  const id = noteId.toLowerCase()
  const expires = Math.floor(now / 1000) + NOTE_PHOTO_TTL_SECONDS
  const digest = await crypto.subtle.sign('HMAC', await importKey(secret, 'sign'), message(id, expires))
  const signature = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${baseUrl.replace(/\/+$/, '')}/functions/v1/note-author-photos?note=${id}&exp=${expires}&sig=${signature}`
}

/**
 * Returns the note ID of a valid, unexpired link, otherwise null.
 * @param {URLSearchParams} params @param {string} secret @param {number} [now]
 */
export async function readNotePhotoLink(params, secret, now = Date.now()) {
  const noteId = params.get('note') || ''
  const expiresText = params.get('exp') || ''
  const signature = params.get('sig') || ''
  if (!UUID_PATTERN.test(noteId) || !/^\d{10}$/.test(expiresText) || !SIGNATURE_PATTERN.test(signature)) return null
  const expires = Number(expiresText)
  if (expires <= now / 1000) return null
  const bytes = Uint8Array.from(signature.match(/../g) || [], (pair) => parseInt(pair, 16))
  // subtle.verify compares in constant time.
  const valid = await crypto.subtle.verify('HMAC', await importKey(secret, 'verify'), bytes, message(noteId, expires))
  return valid ? noteId : null
}
