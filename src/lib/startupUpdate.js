// Load the newest version whenever the app starts (opened again, or reloaded).
//
// OPS-17 keeps a downloaded version waiting so the app never reloads under a
// member who is busy. But a waiting version does not take over on a plain
// reload (the old one stays in control while the page reloads), and installed
// apps are rarely closed completely, so members had to reload many times.
//
// Now a start of the app is the moment to switch, because nothing is open yet:
//   1. Before the first screen: if a newer version is already waiting, switch
//      to it and reload once.
//   2. Right after start: if a newer version finishes downloading within
//      STARTUP_WINDOW_MS and the member has not touched or typed anything yet,
//      switch to it as well.
// Later in a session the UpdatePrompt sheet still asks first, and the next
// start applies it anyway.

export const STARTUP_RELOAD_FLAG = 'uvain:startup-update-reload'
// A second switch within this time is skipped, so a version that cannot take
// control never makes the page reload in a loop.
export const STARTUP_RELOAD_GUARD_MS = 30 * 1000
export const STARTUP_WINDOW_MS = 15 * 1000
const CONTROL_WAIT_MS = 4000
const REGISTRATION_WAIT_MS = 1500

function readFlag(storage) {
  try { return Number(storage?.getItem(STARTUP_RELOAD_FLAG)) || 0 } catch { return 0 }
}

function writeFlag(storage, value) {
  try { storage?.setItem(STARTUP_RELOAD_FLAG, String(value)) } catch { /* storage unavailable */ }
}

/** True when this start may switch versions (not right after another switch). */
export function mayReloadForUpdate({ storage, now }) {
  const last = readFlag(storage)
  return !(last > 0 && now() - last < STARTUP_RELOAD_GUARD_MS)
}

/**
 * Step 1. Resolves true when the page is about to reload into the waiting
 * version (the caller then must not render), false to go on normally.
 * Never rejects and never waits more than a few seconds.
 */
export async function switchToWaitingVersionOnStart({
  serviceWorker = globalThis.navigator?.serviceWorker,
  storage = globalThis.window?.sessionStorage,
  reload = () => globalThis.window.location.reload(),
  now = () => Date.now(),
  setTimer = globalThis.setTimeout,
} = {}) {
  try {
    if (!serviceWorker?.getRegistration || !serviceWorker.controller) return false
    if (!mayReloadForUpdate({ storage, now })) return false
    const registration = await Promise.race([
      serviceWorker.getRegistration(),
      new Promise((resolve) => setTimer(() => resolve(null), REGISTRATION_WAIT_MS)),
    ])
    const waiting = registration?.waiting
    if (!waiting) return false

    writeFlag(storage, now())
    const tookControl = await Promise.race([
      new Promise((resolve) => {
        serviceWorker.addEventListener?.('controllerchange', () => resolve(true), { once: true })
        // Same message the 업데이트 button sends (workbox messageSkipWaiting).
        waiting.postMessage({ type: 'SKIP_WAITING' })
      }),
      new Promise((resolve) => setTimer(() => resolve(false), CONTROL_WAIT_MS)),
    ])
    if (!tookControl) return false
    reload()
    return true
  } catch {
    return false
  }
}

/**
 * Step 2. Returns a function to call when a new version is waiting. It applies
 * the version (and returns true) only while the app has just started and the
 * member has not interacted yet; otherwise it returns false and the caller
 * shows the UpdatePrompt sheet as before.
 */
export function createStartupUpdateWindow({
  target = globalThis.window,
  storage = globalThis.window?.sessionStorage,
  now = () => Date.now(),
  startedAt = now(),
  windowMs = STARTUP_WINDOW_MS,
} = {}) {
  let interacted = false
  const events = ['pointerdown', 'keydown', 'touchstart']
  const markInteracted = () => {
    interacted = true
    for (const type of events) target?.removeEventListener?.(type, markInteracted, true)
  }
  for (const type of events) target?.addEventListener?.(type, markInteracted, { capture: true, passive: true })

  return function applyIfStillStarting(apply) {
    if (interacted || now() - startedAt > windowMs) return false
    if (!mayReloadForUpdate({ storage, now })) return false
    writeFlag(storage, now())
    apply()
    return true
  }
}
