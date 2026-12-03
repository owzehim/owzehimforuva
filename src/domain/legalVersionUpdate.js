// When the server requires newer legal documents than this app version has,
// the consent screen loads the newest app version by itself. Guard against a
// reload loop: if the app already reloaded for the same required version a
// moment ago and still does not have it (for example while a deploy is still
// running), stop and let the member retry by hand.

const ATTEMPT_KEY = 'uvain-legal-version-update'
const RETRY_AFTER_MS = 2 * 60 * 1000

function storage() {
  try { return window.sessionStorage } catch { return null }
}

/** Pure check, used by the screen and the tests. */
export function autoLoadAllowed(requiredVersion, appVersion, lastAttempt, now = Date.now()) {
  if (!requiredVersion || requiredVersion === appVersion) return false
  if (!lastAttempt || lastAttempt.version !== requiredVersion) return true
  return now - lastAttempt.at > RETRY_AFTER_MS
}

function readLastAttempt() {
  try {
    return JSON.parse(storage()?.getItem(ATTEMPT_KEY) || 'null')
  } catch {
    return null
  }
}

export function shouldAutoLoadNewestVersion(requiredVersion, appVersion) {
  return autoLoadAllowed(requiredVersion, appVersion, readLastAttempt())
}

export function rememberAutoLoadAttempt(requiredVersion) {
  try { storage()?.setItem(ATTEMPT_KEY, JSON.stringify({ version: requiredVersion, at: Date.now() })) } catch { /* private mode */ }
}
