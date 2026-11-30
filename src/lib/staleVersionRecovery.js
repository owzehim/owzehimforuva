// OPS-17 follow-up: recover when a page file of an older version is gone.
//
// After a deploy, a tab still running the old version may ask for a page file
// (/assets/<name>-<hash>.js) that no longer exists. A plain reload does not
// always help: the old service worker stays in control (OPS-17 keeps new
// versions waiting until the member taps 업데이트), serves the old index.html
// again, and that page asks for the same missing file.
//
// Here, and only here, the waiting version may be activated without the
// card: the old version cannot open the page anyway. Normal navigation keeps
// the user-confirmed update flow.

export const RELOAD_FLAG = 'uvain:lazy-page-reload'
const WAIT_MS = 5000

function wait(ms, setTimer) {
  return new Promise((resolve) => setTimer(resolve, ms))
}

// Resolves when the installing worker is ready to activate (or gave up).
function whenInstalled(worker, ms, setTimer) {
  if (!worker || worker.state !== 'installing') return Promise.resolve()
  return Promise.race([
    new Promise((resolve) => {
      const check = () => {
        if (worker.state !== 'installing') {
          worker.removeEventListener?.('statechange', check)
          resolve()
        }
      }
      worker.addEventListener?.('statechange', check)
    }),
    wait(ms, setTimer),
  ])
}

/**
 * Check for a newer service worker and, if one is waiting, activate it.
 * Resolves true when a newer version took control (or was asked to).
 * Never rejects: without a service worker it simply resolves false.
 */
export async function activateNewerVersion({
  serviceWorker = globalThis.navigator?.serviceWorker,
  setTimer = globalThis.setTimeout,
  timeoutMs = WAIT_MS,
} = {}) {
  try {
    if (!serviceWorker?.getRegistration) return false
    const registration = await serviceWorker.getRegistration()
    if (!registration) return false

    if (!registration.waiting) {
      // The deploy may be newer than the last hourly check.
      await Promise.race([registration.update?.().catch(() => {}), wait(timeoutMs, setTimer)])
      await whenInstalled(registration.installing, timeoutMs, setTimer)
    }

    const waiting = registration.waiting
    if (!waiting) return false

    await Promise.race([
      new Promise((resolve) => {
        serviceWorker.addEventListener?.('controllerchange', resolve, { once: true })
        // Same message the 업데이트 button sends (workbox messageSkipWaiting).
        waiting.postMessage({ type: 'SKIP_WAITING' })
      }),
      wait(timeoutMs, setTimer),
    ])
    return true
  } catch {
    return false
  }
}

/**
 * Wrap a page import: if it fails, load the newest version once and reload.
 * A second failure in the same tab session shows the error screen (no loop).
 */
export function loadWithRecovery(load, {
  storage = globalThis.window?.sessionStorage,
  reload = () => globalThis.window.location.reload(),
  activate = activateNewerVersion,
} = {}) {
  return (async () => {
    try {
      const page = await load()
      try { storage?.removeItem(RELOAD_FLAG) } catch { /* storage unavailable */ }
      return page
    } catch (error) {
      let alreadyReloaded
      try {
        alreadyReloaded = storage.getItem(RELOAD_FLAG) === '1'
        if (!alreadyReloaded) storage.setItem(RELOAD_FLAG, '1')
      } catch {
        // Without storage a reload could loop; show the error screen instead.
        alreadyReloaded = true
      }
      if (alreadyReloaded) throw error
      await activate()
      reload()
      return new Promise(() => {})
    }
  })()
}

/** Error screen's 다시 불러오기: the member asked, so load the newest version. */
export async function reloadToNewestVersion({
  reload = () => globalThis.window.location.reload(),
  activate = activateNewerVersion,
} = {}) {
  await activate()
  reload()
}

// Browser messages for a page file that could not be loaded (Chrome, Firefox,
// Safari, and Safari when the server answered with index.html instead).
const STALE_FILE_MESSAGES = [
  'failed to fetch dynamically imported module',
  'error loading dynamically imported module',
  'importing a module script failed',
  'is not a valid javascript mime type',
]

export function isStalePageFileError(error) {
  const message = String(error?.message ?? error ?? '').toLowerCase()
  return STALE_FILE_MESSAGES.some((text) => message.includes(text))
}
