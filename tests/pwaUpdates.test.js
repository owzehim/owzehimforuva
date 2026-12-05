import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

// startServiceWorker() from main.jsx, without the first-screen switch and render.
const source = (await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8'))
  .replace(/^import .*\r?\n/gm, '')
  .replace(/function renderApp\(\) \{[\s\S]*?\r?\n\}\r?\n/, '')
  .split("if ('serviceWorker' in navigator) {")[0]
  + "\nif ('serviceWorker' in navigator) startServiceWorker()\n"

// `starting`: the app has just started and nothing was touched yet.
function runRegistration({ supported = true, rejectUpdate = false, starting = false } = {}) {
  let options
  let interval
  let reloads = 0
  let activations = 0
  let checks = 0
  let warnings = 0
  const worker = new EventTarget()
  const document = new EventTarget()
  document.visibilityState = 'visible'
  vm.runInNewContext(source, {
    navigator: supported ? { serviceWorker: worker } : {}, document,
    window: { location: { reload: () => reloads++ } },
    registerSW: value => { options = value; return () => activations++ },
    createStartupUpdateWindow: () => (apply) => { if (starting) apply(); return starting },
    markUpdateReady: () => {},
    setInterval: (callback, milliseconds) => { interval = { callback, milliseconds } },
    console: { warn: () => warnings++, error() {} },
  })
  const registration = { update: async () => { checks++; if (rejectUpdate) throw new Error('offline') } }
  return {
    worker, document, registration, options, get interval() { return interval },
    get reloads() { return reloads }, get activations() { return activations },
    get checks() { return checks }, get warnings() { return warnings },
  }
}

test('right after start, before anything is touched, a waiting update is applied', () => {
  const f = runRegistration({ starting: true })
  f.options.onNeedRefresh?.()
  assert.equal(f.activations, 1)
})

test('during use, waiting updates never request activation or reload the active page', () => {
  const f = runRegistration()
  assert.equal(f.options.immediate, true)
  f.worker.dispatchEvent(new Event('controllerchange'))
  f.options.onNeedRefresh?.()
  f.worker.dispatchEvent(new Event('controllerchange'))
  assert.equal(f.reloads, 0)
  assert.equal(f.activations, 0)
})

test('update downloads are checked on startup, hourly and on return, without activating them', () => {
  const f = runRegistration()
  f.options.onRegisteredSW('/sw.js', f.registration)
  assert.equal(f.checks, 1)
  assert.equal(f.interval.milliseconds, 60 * 60 * 1000)
  f.interval.callback()
  f.document.visibilityState = 'hidden'
  f.document.dispatchEvent(new Event('visibilitychange'))
  assert.equal(f.checks, 2)
  f.document.visibilityState = 'visible'
  f.document.dispatchEvent(new Event('visibilitychange'))
  assert.equal(f.checks, 3)
  assert.equal(f.activations, 0)
  assert.equal(f.reloads, 0)
})

test('offline update checks and browsers without workers remain usable', async () => {
  assert.equal(runRegistration({ supported: false }).options, undefined)
  const f = runRegistration({ rejectUpdate: true })
  f.options.onRegisteredSW('/sw.js', f.registration)
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(f.warnings, 1)
  assert.equal(f.reloads, 0)
})
