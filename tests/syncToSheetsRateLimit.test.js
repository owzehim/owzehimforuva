// Audit C-sync-to-sheets-unthrottled-apps-script-fanout: review Sheet sends are
// limited per member (20 per hour), before any Sheet work.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const source = readFileSync('supabase/functions/sync-to-sheets/index.ts', 'utf8')

test('sync-to-sheets consumes a per-member rate limit', () => {
  assert.match(source, /consume_edge_rate_limit', \{\s*p_key_hash: await sha256Hex\(`sync-to-sheets:\$\{userId\}`\),\s*p_limit: 20,\s*p_window_seconds: 3600,/)
  assert.match(source, /allowed !== true\) \{\s*return new Response\([\s\S]*?status: 429/)
})

test('the limit is checked after login checks and before any Sheet work', () => {
  const limit = source.indexOf("rpc('consume_edge_rate_limit'")
  assert.ok(source.indexOf('hasActiveDeviceSession(') < limit)
  assert.ok(limit < source.indexOf('queueAndSendReviewSheetRows(admin'))
})
