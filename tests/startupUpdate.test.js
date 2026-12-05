// The app switches to the newest version on every start (opened again or
// reloaded), not only after a tap on 업데이트 or after closing every window.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  createStartupUpdateWindow,
  STARTUP_RELOAD_FLAG,
  STARTUP_RELOAD_GUARD_MS,
  STARTUP_WINDOW_MS,
  switchToWaitingVersionOnStart,
} from '../src/lib/startupUpdate.js'

function memoryStorage() {
  const data = new Map()
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    data,
  }
}

function fakeServiceWorker({ waiting = true, controller = true, takesControl = true } = {}) {
  const listeners = {}
  const sent = []
  const worker = { postMessage: (message) => {
    sent.push(message)
    if (takesControl) listeners.controllerchange?.()
  } }
  return {
    sent,
    controller: controller ? {} : null,
    getRegistration: async () => ({ waiting: waiting ? worker : null }),
    addEventListener: (type, listener) => { listeners[type] = listener },
  }
}

const instantTimer = (resolve, ms) => setTimeout(resolve, Math.min(ms, 5))

test('a waiting version takes over before the first screen, with one reload', async () => {
  const serviceWorker = fakeServiceWorker()
  const storage = memoryStorage()
  let reloads = 0
  const result = await switchToWaitingVersionOnStart({ serviceWorker, storage, reload: () => reloads++, now: () => 1000, setTimer: instantTimer })
  assert.equal(result, true)
  assert.equal(reloads, 1)
  assert.deepEqual(serviceWorker.sent, [{ type: 'SKIP_WAITING' }])
  assert.equal(storage.data.get(STARTUP_RELOAD_FLAG), '1000')
})

test('no waiting version, first visit, or a switch just now: the app opens normally', async () => {
  let reloads = 0
  const reload = () => reloads++
  assert.equal(await switchToWaitingVersionOnStart({ serviceWorker: fakeServiceWorker({ waiting: false }), storage: memoryStorage(), reload, setTimer: instantTimer }), false)
  assert.equal(await switchToWaitingVersionOnStart({ serviceWorker: fakeServiceWorker({ controller: false }), storage: memoryStorage(), reload, setTimer: instantTimer }), false)
  const storage = memoryStorage()
  storage.setItem(STARTUP_RELOAD_FLAG, 1000)
  assert.equal(await switchToWaitingVersionOnStart({ serviceWorker: fakeServiceWorker(), storage, reload, now: () => 1000 + STARTUP_RELOAD_GUARD_MS - 1, setTimer: instantTimer }), false)
  assert.equal(await switchToWaitingVersionOnStart({ serviceWorker: undefined, storage: memoryStorage(), reload, setTimer: instantTimer }), false)
  assert.equal(reloads, 0)
})

test('a version that never takes control does not reload', async () => {
  let reloads = 0
  const result = await switchToWaitingVersionOnStart({ serviceWorker: fakeServiceWorker({ takesControl: false }), storage: memoryStorage(), reload: () => reloads++, setTimer: instantTimer })
  assert.equal(result, false)
  assert.equal(reloads, 0)
})

function fakeTarget() {
  const listeners = new Map()
  return {
    addEventListener: (type, listener) => listeners.set(type, listener),
    removeEventListener: (type) => listeners.delete(type),
    fire: (type) => listeners.get(type)?.(),
  }
}

test('a version that arrives right after start is applied if the member has not touched anything', () => {
  let clock = 0
  const applyIfStillStarting = createStartupUpdateWindow({ target: fakeTarget(), storage: memoryStorage(), now: () => clock })
  clock = STARTUP_WINDOW_MS - 1
  let applied = 0
  assert.equal(applyIfStillStarting(() => applied++), true)
  assert.equal(applied, 1)
})

test('after a touch, a key or the start window, the card asks instead', () => {
  for (const type of ['pointerdown', 'keydown', 'touchstart']) {
    const target = fakeTarget()
    const applyIfStillStarting = createStartupUpdateWindow({ target, storage: memoryStorage(), now: () => 0 })
    target.fire(type)
    assert.equal(applyIfStillStarting(() => assert.fail('must not apply')), false, type)
  }
  let clock = 0
  const late = createStartupUpdateWindow({ target: fakeTarget(), storage: memoryStorage(), now: () => clock })
  clock = STARTUP_WINDOW_MS + 1
  assert.equal(late(() => assert.fail('must not apply')), false)
})

test('main.jsx checks for a waiting version before rendering and uses the start window', () => {
  const main = readFileSync('src/main.jsx', 'utf8')
  assert.match(main, /switchToWaitingVersionOnStart\(\)\.then\(\(reloading\) => \{\s*if \(reloading\) return\s*startServiceWorker\(\)\s*renderApp\(\)/)
  assert.match(main, /if \(applyIfStillStarting\(apply\)\) return\s*if \(typeof markUpdateReady === 'function'\) markUpdateReady\(apply\)/)
})
