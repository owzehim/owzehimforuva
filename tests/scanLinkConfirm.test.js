// A /scan?t= link may come from someone else, so it waits for a Check-IN tap;
// a QR scanned inside the app still checks in at once.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const page = readFileSync('src/pages/ScanPage.jsx', 'utf8')

test('in-app scans (navigation state) check in immediately', () => {
  assert.match(page, /const rawValue = location\.state\?\.rawValue\s*if \(!rawValue \|\| processedInitialScanRef\.current === rawValue\) return\s*processedInitialScanRef\.current = rawValue\s*handleScan\(rawValue\)/)
})

test('link scans start on the confirm step and wait for the Check-IN button', () => {
  assert.match(page, /function linkedScanFrom\(location\) \{\s*if \(location\.state\?\.rawValue\) return null/)
  assert.match(page, /useState\(\(\) => \(pendingLinkScan \? STATE\.CONFIRM : STATE\.SCANNING\)\)/)
  assert.match(page, /onClick=\{confirmLinkScan\}[\s\S]*?>\s*Check-IN\s*<\/button>/)
})

test('the token still leaves the address bar', () => {
  assert.match(page, /if \(new URLSearchParams\(location\.search\)\.has\('t'\)\) \{\s*navigate\('\/scan', \{ replace: true, state: location\.state \}\)/)
})
