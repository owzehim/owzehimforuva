// CITS report v5, low-priority leftovers: SEC-56, SEC-63, SEC-64 note, OPS-19.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createNotePhotoLink, readNotePhotoLink, NOTE_PHOTO_TTL_SECONDS } from '../supabase/functions/_shared/notePhotoLink.js'

const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n')
const NOTE = '11111111-1111-4111-8111-111111111111'
const OTHER = '22222222-2222-4222-8222-222222222222'
const KEY = 'test-key-0123456789-0123456789-0123456789'

test('SEC-56: a photo link opens one note for one hour, and cannot be changed', async () => {
  const now = Date.UTC(2026, 11, 26)
  const link = new URL(await createNotePhotoLink('https://x.supabase.co/', NOTE, KEY, now))
  assert.equal(link.pathname, '/functions/v1/note-author-photos')
  assert.deepEqual([...link.searchParams.keys()], ['note', 'exp', 'sig'], 'no user ID, no path')
  const open = (change = {}, key = KEY, at = now) => {
    const params = new URLSearchParams(link.searchParams)
    for (const [name, value] of Object.entries(change)) params.set(name, value)
    return readNotePhotoLink(params, key, at)
  }
  assert.equal(await open(), NOTE)
  assert.equal(await open({ note: OTHER }), null)
  assert.equal(await open({ exp: '9999999999' }), null)
  assert.equal(await open({ sig: '0'.repeat(64) }), null)
  assert.equal(await open({ sig: '' }), null)
  assert.equal(await open({}, `${KEY}x`), null)
  assert.equal(await open({}, KEY, now + NOTE_PHOTO_TTL_SECONDS * 1000), null)
  await assert.rejects(createNotePhotoLink('https://x', NOTE, '', now))
})

test('SEC-56: the function checks the login itself, and looks the note up for every photo', () => {
  assert.match(read('supabase/config.toml'), /\[functions\.note-author-photos\]\nenabled = true\n(#.*\n)*verify_jwt = false/)
  const fn = read('supabase/functions/note-author-photos/index.ts')
  assert.match(fn, /hasVerifiedAppLogin\(token, user\.id\)/)
  assert.equal(fn.match(/\.is\('hidden_at', null\)/g).length, 2)
  assert.equal(fn.match(/\.eq\('is_anonymous', false\)/g).length, 2)
})

test('SEC-63: only the fixed test account can skip the e-mail code', () => {
  const sql = read('supabase/migrations/20261226150000_sec63_ops19_leftovers.sql')
  assert.match(sql, /CHECK \(reason = 'test'\)/)
  const email = read('supabase/functions/_shared/requireVerifiedLogin.ts').match(/DEVICE_CHECK_EXEMPT_TEST_EMAIL = '([^']+)'/)[1]
  assert.ok(sql.includes(`lower(u.email) = '${email}'`), 'same address in the database and the functions')
})

test('SEC-64: the Sheet retry job has a secret that cannot start the deletion job', () => {
  const fn = read('supabase/functions/privacy-retention-sync/index.ts')
  assert.match(fn, /Deno\.env\.get\(isSheetRetry \? 'SHEET_RETRY_SECRET' : 'RETENTION_JOB_SECRET'\)/)
  assert.doesNotMatch(read('.github/workflows/sheet-sync-retry.yml'), /RETENTION_JOB_SECRET/)
  assert.doesNotMatch(read('scripts/set-sheet-retry-secret.ps1'), /Write-Host[^\n]*\$secret/)
})

test('OPS-19: the check covers MAINTAIN; a failed schema snapshot opens an issue', () => {
  assert.match(read('supabase/checks/permission-check.sql'), /\('TRUNCATE'\), \('REFERENCES'\), \('TRIGGER'\), \('MAINTAIN'\)/)
  assert.match(read('.github/workflows/schema-snapshot.yml'), /alert-on-failure:\n {4}needs: snapshot\n {4}if: \$\{\{ failure\(\) \}\}/)
})
