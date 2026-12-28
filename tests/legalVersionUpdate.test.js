// The consent screen loads the newest app version itself when the server
// requires newer documents, instead of asking the member to close the app.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { autoLoadAllowed } from '../src/domain/legalVersionUpdate.js'
import { loadNewestVersion, markUpdateReady, registerUpdateCheck } from '../src/lib/appUpdate.js'

test('auto-load only when versions differ, and not again in a loop', () => {
  const now = 1_000_000
  assert.equal(autoLoadAllowed('2026-12-01-01', '2026-12-01-01', null, now), false, 'same version')
  assert.equal(autoLoadAllowed(null, '2026-12-01-01', null, now), false, 'no server version')
  assert.equal(autoLoadAllowed('2026-12-01-01', '2026-11-13-02', null, now), true, 'first time')
  const justTried = { version: '2026-12-01-01', at: now - 30_000 }
  assert.equal(autoLoadAllowed('2026-12-01-01', '2026-11-13-02', justTried, now), false, 'just reloaded for this version')
  const longAgo = { version: '2026-12-01-01', at: now - 3 * 60_000 }
  assert.equal(autoLoadAllowed('2026-12-01-01', '2026-11-13-02', longAgo, now), true)
  const otherVersion = { version: '2026-11-13-02', at: now - 1_000 }
  assert.equal(autoLoadAllowed('2026-12-01-01', '2026-11-13-02', otherVersion, now), true)
})

test('loadNewestVersion asks for an update and activates it when it arrives', async () => {
  let activated = 0
  registerUpdateCheck(async () => {
    // the service worker finds the new version and reports it as waiting
    setTimeout(() => markUpdateReady(() => { activated += 1 }), 5)
  })
  const result = await loadNewestVersion({ timeoutMs: 1000, reload: () => assert.fail('no plain reload with a service worker') })
  assert.equal(result, 'applied')
  assert.equal(activated, 1)
})

test('the consent screen uses it on open and on a version mismatch', () => {
  const page = readFileSync('src/pages/LegalConsentPage.jsx', 'utf8')
  assert.match(page, /if \(!outdated\) return undefined[\s\S]*startVersionUpdate\(requiredVersion\)/)
  assert.match(readFileSync('src/App.jsx', 'utf8'), /requiredVersion=\{legalConsentState\.requiredVersion\}/)
  assert.match(page, /if \(mismatch\) \{[\s\S]*startVersionUpdate\(/)
  assert.doesNotMatch(page, /앱을 완전히 닫았다가/)
  assert.match(readFileSync('src/main.jsx', 'utf8'), /registerUpdateCheck\(\(\) => registration\.update\(\)\)/)
})

test('the checkboxes are never shown while the app still has the old texts', () => {
  const page = readFileSync('src/pages/LegalConsentPage.jsx', 'utf8')
  // Loading from the very first render, so the form does not flash first.
  assert.match(page, /useState\(outdated \? 'loading' : 'idle'\)/)
  const loading = page.indexOf("if (versionUpdate === 'loading') {")
  const failed = page.indexOf(") : versionUpdate === 'failed' ? (")
  const boxes = page.indexOf('type="checkbox"')
  assert.ok(loading > 0 && loading < failed && failed < boxes)
})

test('a failed load (no connection) is not remembered, so it can retry right away', async () => {
  // A fresh copy of the module: the test above left an update marked as ready.
  const fresh = await import('../src/lib/appUpdate.js?offline-case')
  let remembered = 0
  fresh.registerUpdateCheck(async () => { throw new Error('offline') })
  const result = await fresh.loadNewestVersion({ timeoutMs: 20, beforeApply: () => { remembered += 1 } })
  assert.equal(result, 'unavailable')
  assert.equal(remembered, 0)
})

test('the consent screen retries by itself when the connection comes back', () => {
  const page = readFileSync('src/pages/LegalConsentPage.jsx', 'utf8')
  assert.match(page, /if \(versionUpdate !== 'failed'\) return undefined[\s\S]*addEventListener\('online', retry\)/)
  assert.match(page, /beforeApply: \(\) => rememberAutoLoadAttempt\(version\)/)
  assert.match(page, /약관 정보를 불러올 수 없습니다\. 인터넷 연결을 확인해 주세요\./)
})
