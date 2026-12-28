// OPS-17: a new app version has finished downloading and is waiting.
// main.jsx reports it here; the UpdatePrompt sheet shows it. During a session
// the app only switches versions when the member taps 업데이트. A start of the
// app (opened again or reloaded) switches by itself: src/lib/startupUpdate.js.

let applyUpdate = null
const listeners = new Set()

export function markUpdateReady(apply) {
  if (typeof apply !== 'function') return
  applyUpdate = apply
  for (const listener of listeners) listener(true)
}

export function isUpdateReady() {
  return applyUpdate !== null
}

export function onUpdateReady(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Activate the waiting version and reload. Only called from a member's tap. */
export function applyWaitingUpdate() {
  if (!applyUpdate) return false
  applyUpdate()
  return true
}

// The sheet covers the screen, so it only opens on the main screens. Staff
// look at the scan result, and sign-in, sign-up, settings, admin and policy
// screens must not be interrupted.
const PROMPT_PATHS = ['/member', '/public']

export function isUpdatePromptAllowedOn(pathname) {
  return PROMPT_PATHS.includes(pathname.replace(/(.)\/$/, '$1'))
}

// Not now: another popup, the policy screen, a loading screen, the check-in
// camera, or a part of the page that asks to wait (data-update-wait: the
// welcome slides, a raised membership card, the events tab, the install sheet).
const BUSY_SELECTOR = [
  '[aria-modal="true"]',
  '[data-legal-consent-screen]',
  '.app-loading-spinner',
  '#qr-scanner-container',
  '[data-update-wait]',
].join(',')

export function isScreenBusy(doc = globalThis.document) {
  if (doc.visibilityState === 'hidden') return true
  if (doc.activeElement?.matches?.('input, textarea, select, [contenteditable="true"]')) return true
  return Boolean(doc.querySelector(BUSY_SELECTOR))
}

// ── Loading the newest version on purpose ─────────────────────────────────
// The legal consent screen cannot go on while the app is older than the
// documents the server requires: the old app would ask the member to accept
// old texts and the server refuses them. There is no work to lose on that
// screen, so it may load the newest version itself instead of asking the
// member to close the app (which on phones often has to be done twice).

let checkForUpdate = null

/** main.jsx registers how to ask the service worker for a new version. */
export function registerUpdateCheck(check) {
  if (typeof check === 'function') checkForUpdate = check
}

/**
 * Activate the newest version and reload. Returns 'applied' when the page is
 * about to reload, or 'unavailable' when no newer version showed up in time.
 */
export async function loadNewestVersion({ timeoutMs = 20000, reload = () => window.location.reload(), beforeApply = () => {} } = {}) {
  if (applyUpdate) {
    beforeApply()
    applyWaitingUpdate()
    return 'applied'
  }
  if (!checkForUpdate) {
    // No service worker (or not registered yet): a plain reload fetches the
    // newest page from the network.
    beforeApply()
    reload()
    return 'applied'
  }
  const ready = new Promise((resolve) => {
    const stop = onUpdateReady(() => { stop(); resolve(true) })
    setTimeout(() => { stop(); resolve(false) }, timeoutMs)
  })
  try {
    await checkForUpdate()
  } catch {
    // offline or blocked: fall through to the timeout
  }
  if (await ready) {
    beforeApply()
    applyWaitingUpdate()
    return 'applied'
  }
  return 'unavailable'
}
