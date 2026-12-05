// A /scan?t= link may come from someone else, so it waits for a Check-IN tap;
// a QR scanned inside the app still checks in at once.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const page = readFileSync('src/pages/ScanPage.jsx', 'utf8')

test('in-app scans (navigation state) check in immediately', () => {
  assert.match(page, /if \(location\.state\?\.rawValue\) \{\s*handleScan\(rawValue\)\s*return\s*\}/)
})

test('link scans wait for the Check-IN button', () => {
  assert.match(page, /setPendingLinkScan\(rawValue\)\s*setState\(STATE\.CONFIRM\)/)
  assert.match(page, /onClick=\{confirmLinkScan\}[\s\S]*?>\s*Check-IN\s*<\/button>/)
})

test('the token still leaves the address bar before anything runs', () => {
  assert.match(page, /if \(linkedToken\) navigate\('\/scan', \{ replace: true, state: location\.state \}\)/)
})
