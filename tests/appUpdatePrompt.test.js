// OPS-17: the "새로운 업데이트가 있습니다" sheet.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  applyWaitingUpdate,
  isScreenBusy,
  isUpdatePromptAllowedOn,
  isUpdateReady,
  markUpdateReady,
  onUpdateReady,
} from '../src/lib/appUpdate.js'

test('nothing is applied until a waiting version is reported and the member taps', () => {
  assert.equal(applyWaitingUpdate(), false)
  let applied = 0
  let notified = 0
  const stop = onUpdateReady(() => notified++)
  markUpdateReady(() => applied++)
  assert.equal(isUpdateReady(), true)
  assert.equal(notified, 1)
  assert.equal(applied, 0, 'reporting a waiting version must not activate it')
  assert.equal(applyWaitingUpdate(), true)
  assert.equal(applied, 1)
  stop()
})

test('the sheet only opens on the main screens', () => {
  for (const path of ['/scan', '/login', '/register', '/reset-password', '/settings', '/settings/password', '/admin', '/legal-consent', '/email-confirmed', '/']) {
    assert.equal(isUpdatePromptAllowedOn(path), false, path)
  }
  for (const path of ['/member', '/member/', '/public']) {
    assert.equal(isUpdatePromptAllowedOn(path), true, path)
  }
})

test('the sheet waits while the member is busy', () => {
  const page = (found, { typing = false, visibilityState = 'visible' } = {}) => ({
    visibilityState,
    activeElement: { matches: () => typing },
    querySelector: (selector) => (found && selector.split(',').includes(found) ? {} : null),
  })
  assert.equal(isScreenBusy(page(null)), false)
  assert.equal(isScreenBusy(page(null, { typing: true })), true)
  assert.equal(isScreenBusy(page(null, { visibilityState: 'hidden' })), true)
  for (const marker of ['[aria-modal="true"]', '[data-legal-consent-screen]', '.app-loading-spinner', '#qr-scanner-container', '[data-update-wait]']) {
    assert.equal(isScreenBusy(page(marker)), true, marker)
  }
  assert.match(readFileSync('src/pages/MemberPage.jsx', 'utf8'), /data-update-wait=\{welcomeSlidesOpen \|\| qrCardLifted/)
})

test('the sheet uses the agreed text and the policy screen marks itself', () => {
  const card = readFileSync('src/components/UpdatePrompt.jsx', 'utf8')
  assert.ok(card.includes('새로운 업데이트가 있습니다'))
  assert.ok(card.includes('나중에'))
  assert.ok(card.includes('업데이트'))
  assert.ok(readFileSync('src/pages/LegalConsentPage.jsx', 'utf8').includes('data-legal-consent-screen'))
})
