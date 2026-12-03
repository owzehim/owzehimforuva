// OPS-17 follow-up: a page file of an old version is gone after a deploy.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  RELOAD_FLAG,
  activateNewerVersion,
  isStalePageFileError,
  loadWithRecovery,
} from '../src/lib/staleVersionRecovery.js'

const now = (callback) => { callback(); return 0 }
const never = () => 0

function memoryStorage() {
  const values = new Map()
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
    values,
  }
}

function fakeServiceWorker({ waiting = null, installing = null, updateFinds = null } = {}) {
  const messages = []
  const listeners = {}
  const makeWorker = (state) => {
    const worker = new EventTarget()
    worker.state = state
    worker.postMessage = (message) => {
      messages.push(message)
      if (message?.type === 'SKIP_WAITING') listeners.controllerchange?.()
    }
    return worker
  }
  const registration = {
    waiting: waiting ? makeWorker('installed') : null,
    installing: installing ? makeWorker('installing') : null,
    updates: 0,
    async update() {
      this.updates++
      if (updateFinds) {
        this.installing = makeWorker('installing')
        const worker = this.installing
        queueMicrotask(() => {
          worker.state = 'installed'
          this.installing = null
          this.waiting = worker
          worker.dispatchEvent(new Event('statechange'))
        })
      }
    },
  }
  return {
    registration,
    messages,
    serviceWorker: {
      getRegistration: async () => registration,
      addEventListener: (type, listener) => { listeners[type] = listener },
    },
  }
}

test('a waiting version is activated before reloading after a missing page file', async () => {
  const sw = fakeServiceWorker({ waiting: true })
  assert.equal(await activateNewerVersion({ serviceWorker: sw.serviceWorker, setTimer: never }), true)
  assert.deepEqual(sw.messages, [{ type: 'SKIP_WAITING' }])
})

test('with nothing waiting yet, it checks for the new deploy and activates it', async () => {
  const sw = fakeServiceWorker({ updateFinds: true })
  assert.equal(await activateNewerVersion({ serviceWorker: sw.serviceWorker, setTimer: never }), true)
  assert.equal(sw.registration.updates, 1)
  assert.deepEqual(sw.messages, [{ type: 'SKIP_WAITING' }])
})

test('no service worker or no newer version: nothing is activated and nothing throws', async () => {
  assert.equal(await activateNewerVersion({ serviceWorker: undefined }), false)
  const sw = fakeServiceWorker()
  assert.equal(await activateNewerVersion({ serviceWorker: sw.serviceWorker, setTimer: now }), false)
  assert.deepEqual(sw.messages, [])
  const broken = { getRegistration: async () => { throw new Error('blocked') } }
  assert.equal(await activateNewerVersion({ serviceWorker: broken }), false)
})

test('an update check that never answers does not block the reload', async () => {
  const registration = { waiting: null, installing: null, update: () => new Promise(() => {}) }
  const serviceWorker = { getRegistration: async () => registration, addEventListener() {} }
  assert.equal(await activateNewerVersion({ serviceWorker, setTimer: now }), false)
})

test('a failed page import activates the newest version, then reloads once', async () => {
  const storage = memoryStorage()
  let reloads = 0
  let activations = 0
  const failing = () => Promise.reject(new TypeError("'text/html' is not a valid JavaScript MIME type."))
  const options = { storage, reload: () => reloads++, activate: async () => { activations++ } }

  const first = loadWithRecovery(failing, options)
  const settled = await Promise.race([first.then(() => 'settled', () => 'settled'), new Promise((r) => setTimeout(() => r('pending'), 20))])
  assert.equal(settled, 'pending', 'the page waits for the reload instead of showing the error screen')
  assert.equal(activations, 1)
  assert.equal(reloads, 1)
  assert.ok(Number(storage.getItem(RELOAD_FLAG)) > 0, 'the reload time is remembered')

  // Same tab after the reload: still failing, so show the error screen (no loop).
  await assert.rejects(loadWithRecovery(failing, options), /MIME type/)
  assert.equal(reloads, 1)
  assert.equal(activations, 1)
})

test('a mark left by an earlier deploy does not block the reload for a later one', async () => {
  const storage = memoryStorage()
  let clock = 1_000_000
  let reloads = 0
  const failing = () => Promise.reject(new TypeError('Importing a module script failed.'))
  const options = { storage, now: () => clock, reload: () => reloads++, activate: async () => {} }

  // An old mark (two minutes ago, or the older '1' format) is ignored: reload again.
  storage.setItem(RELOAD_FLAG, String(clock - 2 * 60 * 1000))
  loadWithRecovery(failing, options)
  await new Promise((r) => setTimeout(r, 5))
  assert.equal(reloads, 1)

  storage.setItem(RELOAD_FLAG, '1')
  loadWithRecovery(failing, options)
  await new Promise((r) => setTimeout(r, 5))
  assert.equal(reloads, 2)

  // Within the minute after a reload, a second failure shows the error screen.
  clock += 10_000
  await assert.rejects(loadWithRecovery(failing, options), /module script/)
  assert.equal(reloads, 2)
})

test('a successful page import clears the guard; no storage means no reload', async () => {
  const storage = memoryStorage()
  storage.setItem(RELOAD_FLAG, '1')
  const page = { default: 'Page' }
  assert.equal(await loadWithRecovery(async () => page, { storage }), page)
  assert.equal(storage.getItem(RELOAD_FLAG), null)

  let reloads = 0
  const noStorage = { getItem() { throw new Error('denied') }, setItem() {}, removeItem() {} }
  await assert.rejects(
    loadWithRecovery(() => Promise.reject(new Error('x')), { storage: noStorage, reload: () => reloads++, activate: async () => {} }),
  )
  assert.equal(reloads, 0)
})

test('only missing-page-file errors count as an old version', () => {
  for (const message of [
    "'text/html' is not a valid JavaScript MIME type.",
    'Failed to fetch dynamically imported module: https://app/assets/AdminPage-abc.js',
    'error loading dynamically imported module',
    'Importing a module script failed.',
  ]) assert.equal(isStalePageFileError(new TypeError(message)), true, message)
  assert.equal(isStalePageFileError(new Error('Cannot read properties of undefined')), false)
  assert.equal(isStalePageFileError(null), false)
})

test('normal updates stay user-confirmed; missing asset files are not answered with index.html', () => {
  const main = readFileSync('src/main.jsx', 'utf8')
  assert.ok(!main.includes('activateNewerVersion'), 'startup must not activate waiting versions')
  const lazyPage = readFileSync('src/lib/lazyPage.js', 'utf8')
  assert.ok(lazyPage.includes('loadWithRecovery'))
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'))
  const spa = vercel.rewrites.find((rule) => rule.destination === '/index.html')
  const source = new RegExp(`^${spa.source}$`)
  assert.equal(source.test('/assets/AdminPage-old.js'), false)
  assert.equal(source.test('/admin'), true)
  assert.equal(source.test('/scan'), true)
})
