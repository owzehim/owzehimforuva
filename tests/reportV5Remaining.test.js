// CITS report v5: SEC-70, PERF-17, FUNC-14, GDPR-25, SEC-64.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PLACE_LIST_COLUMNS } from '../src/domain/placeColumns.js'
import { nextAttemptDelayMs, REWARD_CLAIM_ALERT_ATTEMPTS, SHEET_RETRY_MAX_ATTEMPTS } from '../supabase/functions/_shared/rewardClaimPayload.js'

const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n')
const migration = read('supabase/migrations/20261226120000_perf17_func14_gdpr25.sql')

test('SEC-70: a network error or timeout releases the send log, so the notice can be sent again', () => {
  const fn = read('supabase/functions/send-content-report-notice/index.ts')
  assert.match(fn, /signal: AbortSignal\.timeout\(RESEND_TIMEOUT_MS\)/)
  assert.match(fn, /\} catch \(error\) \{\n\s+await releaseClaim\(\)\n\s+throw error\n/)
  assert.equal(fn.match(/await releaseClaim\(\)/g).length, 2, 'refused by Resend, and no answer at all')
  assert.match(fn, /'Idempotency-Key': `content-report\//, 'a repeated request cannot send twice')
})

test('PERF-17: place lists leave the scrap board out; the card loads its own', () => {
  const columns = PLACE_LIST_COLUMNS.split(', ')
  assert.ok(!columns.includes('scrap_board'))
  for (const page of ['MemberPage', 'PublicPage']) {
    const source = read(`src/pages/${page}.jsx`)
    assert.match(source, /\.select\(PLACE_LIST_COLUMNS\)/)
    assert.doesNotMatch(source, /from\('restaurants'\)\s*\.select\('\*'\)/)
  }
  // Every other column of the table is in the list, so nothing goes missing.
  const table = read('supabase/baselines/production-schema-20261113.sql')
    .split('CREATE TABLE IF NOT EXISTS "public"."restaurants" (')[1].split('\n);')[0]
  const all = [...table.matchAll(/^ {4}"([a-z_]+)" /gm)].map((match) => match[1])
  all.push('texts_en') // 20261229200000_english_admin_texts.sql
  assert.ok(all.length > 25)
  assert.deepEqual([...columns].sort(), all.filter((name) => name !== 'scrap_board').sort())
  assert.match(read('src/components/SpotCard.jsx'), /useScrapBoard\(selectedId, isScrapReviewBox\(getReviewBoxType\(selected\)\)\)/)
})

test('FUNC-14: retries stop after about three to four weeks, with a final state', () => {
  assert.ok(SHEET_RETRY_MAX_ATTEMPTS > REWARD_CLAIM_ALERT_ATTEMPTS, 'the alert comes first')
  let total = 0
  for (let attempt = 1; attempt < SHEET_RETRY_MAX_ATTEMPTS; attempt += 1) total += nextAttemptDelayMs(attempt)
  const days = total / 86_400_000
  assert.ok(days > 20 && days < 30, `${days} days`)
  const queue = read('supabase/functions/_shared/sheetQueue.ts')
  assert.match(queue, /attempts >= SHEET_RETRY_MAX_ATTEMPTS \? \{ gave_up_at:/)
  assert.ok(queue.indexOf('await reserveQueueRow(admin, table, row)') < queue.indexOf('await send(row).catch'), 'reserved before sending')
  assert.equal(queue.match(/\.is\('gave_up_at', null\)/g).length, 3, 'reserve, due rows and alert count skip given-up rows')
  assert.match(migration, /ADD COLUMN IF NOT EXISTS gave_up_at timestamptz/)
})

test('GDPR-25: administrator records are deleted after 12 months, only by the server job', () => {
  assert.match(migration, /DELETE FROM public\.admin_action_audit AS a\s+WHERE a\.created_at < now\(\) - interval '12 months'/)
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.cleanup_old_admin_action_audit\(\) FROM PUBLIC, anon, authenticated;/)
  assert.match(read('supabase/functions/privacy-retention-sync/index.ts'), /admin\.rpc\('cleanup_old_admin_action_audit'\)/)
})

test('SEC-64: the GitHub jobs work with a read-only account; no password in the repository', () => {
  const role = read('supabase/migrations/20261226130000_sec64_ci_readonly_role.sql')
  assert.match(role, /LOGIN BYPASSRLS NOCREATEDB NOCREATEROLE/)
  assert.match(role, /GRANT pg_read_all_data TO ci_readonly;/)
  assert.doesNotMatch(role.replace(/^--.*$/gm, ''), /PASSWORD|pg_write_all_data/i)
  for (const file of ['backup-production-db', 'schema-snapshot']) {
    const workflow = read(`.github/workflows/${file}.yml`)
    assert.match(workflow, /ci-db-dump\.sh/)
    assert.doesNotMatch(workflow, /supabase db dump --db-url/, 'the plain CLI dump needs the postgres role')
  }
  const setter = read('scripts/set-ci-db-password.ps1')
  assert.doesNotMatch(setter, /Write-Host[^\n]*\$(password|verifier)/)
})
