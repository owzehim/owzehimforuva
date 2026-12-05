// A review or stamp-claim update for a check-in whose Sheet row an admin
// deleted gives up instead of retrying every day; the row is never written
// back. It keeps retrying while the check-in row itself is still queued.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const post = readFileSync('supabase/functions/_shared/appsScriptPost.ts', 'utf8')
const queue = readFileSync('supabase/functions/_shared/sheetQueue.ts', 'utf8')
const master = readFileSync('scripts/apps-script/master-sheet.gs', 'utf8')
const partner = readFileSync('scripts/apps-script/partner-owner.gs', 'utf8')

test('both Apps Scripts answer "row not found" for a missing check-in row', () => {
  assert.match(master, /' row not found for redemption_id: '/)
  assert.match(partner, /' row not found for redemption_id: '/)
})

test('"row not found" becomes row_missing', () => {
  assert.match(post, /message\.includes\('row not found'\)\s*\? 'row_missing'/)
})

test('row_missing is dropped only when no check-in row for it is still queued', () => {
  assert.match(queue, /result\.errorCode !== 'row_missing'/)
  assert.match(queue, /\.eq\('kind', 'checkin'\)\s*\.eq\('redemption_id', row\.redemption_id\)\s*\.eq\('target', row\.target\)/)
  assert.match(queue, /return !error && count === 0/)
  assert.match(queue, /result\.drop \|\| await sheetRowWasDeleted\(admin, table, row, result\)/)
})

test('nothing re-creates rows: check-in rows are written once, updates only edit existing rows', () => {
  assert.doesNotMatch(master, /function updateReview[\s\S]*?appendRow[\s\S]*?\nfunction updateStampClaim/)
})
