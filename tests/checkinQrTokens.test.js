// Check-in QR tokens: printed store QRs carry a random token instead of the
// store ID; the server finds the store and refuses ID-only QRs (SEC-69).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseCheckinQr, CHECKIN_TOKEN_PATTERN as APP_PATTERN } from '../src/domain/checkinQr.js'
import {
  CHECKIN_TOKEN_PATTERN as SERVER_PATTERN,
  readCheckinRequest,
} from '../supabase/functions/_shared/checkinToken.js'

const TOKEN = 'Ab3_dE5-fG7hJ9kL1mN2pQ'

test('app and server accept the same 22-character token format', () => {
  assert.equal(APP_PATTERN.source, SERVER_PATTERN.source)
  assert.equal(TOKEN.length, 22)
  assert.ok(APP_PATTERN.test(TOKEN))
})

test('a new QR address yields the token, never a store ID', () => {
  assert.deepEqual(parseCheckinQr(`https://app.uva-in.nl/scan?t=${TOKEN}`), { checkinToken: TOKEN })
  assert.deepEqual(parseCheckinQr(`https://app.uva-in.nl/scan?t=${TOKEN}&store_id=X`), { checkinToken: TOKEN })
})

test('a malformed token is rejected instead of falling back to the store ID', () => {
  assert.equal(parseCheckinQr('https://app.uva-in.nl/scan?t=short&store_id=X'), null)
  assert.equal(parseCheckinQr(`https://app.uva-in.nl/scan?t=${TOKEN}!`), null)
})

test('old QRs keep working during the switch-over', () => {
  assert.deepEqual(parseCheckinQr('https://app.uva-in.nl/?store_id=Gyojasang'), { storeId: 'Gyojasang' })
  assert.deepEqual(parseCheckinQr('store:Gyojasang'), { storeId: 'Gyojasang' })
  assert.equal(parseCheckinQr('hello'), null)
  assert.equal(parseCheckinQr(''), null)
  assert.equal(parseCheckinQr(null), null)
})

test('the server reads a token or a store ID, nothing else', () => {
  assert.deepEqual(readCheckinRequest({ checkinToken: TOKEN }), { checkinToken: TOKEN })
  assert.equal(readCheckinRequest({ checkinToken: 'bad', storeId: 'X' }), null)
  assert.deepEqual(readCheckinRequest({ storeId: ' X ' }), { storeId: 'X' })
  assert.equal(readCheckinRequest({ storeId: { id: 'X' } }), null)
  assert.equal(readCheckinRequest({ storeId: 'x'.repeat(201) }), null)
  assert.equal(readCheckinRequest(null), null)
  assert.equal(readCheckinRequest([]), null)
})

test('SEC-69: an ID-only QR is always refused, whatever the settings or token history', () => {
  const fn = readFileSync('supabase/functions/log-redemption/index.ts', 'utf8')
  assert.doesNotMatch(fn, /CHECKIN_ALLOW_STORE_ID_QR/)
  assert.doesNotMatch(fn, /legacyStoreIdAllowed/)
  assert.match(fn, /\} else \{\s+return qrResponse\(403, '이 매장의 QR이 새로 변경되었습니다\. 매장에 있는 새 QR을 스캔해 주세요\.'\)\s+\}/)
  assert.doesNotMatch(readFileSync('supabase/functions/_shared/checkinToken.js', 'utf8'), /export function legacyStoreIdAllowed/)
})

test('log-redemption resolves the store from the token on the server', () => {
  const fn = readFileSync('supabase/functions/log-redemption/index.ts', 'utf8')
  assert.match(fn, /readCheckinRequest\(/)
  assert.match(fn, /from\('partnership_private'\)[\s\S]*?\.eq\('checkin_token', checkinRequest\.checkinToken\)/)
  // Token use is recorded only after a real check-in, after the test-account return.
  assert.ok(fn.indexOf('checkin_first_used_at: usedAt') > fn.indexOf("sheetSync: 'not logged (test mode)'"))
})

test('the token table is server-only', () => {
  const sql = readFileSync('supabase/migrations/20261130100000_checkin_qr_tokens.sql', 'utf8')
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/)
  assert.match(sql, /REVOKE ALL ON TABLE public\.partnership_checkin_tokens FROM PUBLIC, anon, authenticated/)
})

test('tokens are managed in the dashboard only: no app RPCs, every store gets one', () => {
  const sql = readFileSync('supabase/migrations/20261130120000_checkin_qr_dashboard_only.sql', 'utf8')
  assert.match(sql, /DROP FUNCTION IF EXISTS public\.admin_list_checkin_qr\(\)/)
  assert.match(sql, /DROP FUNCTION IF EXISTS public\.admin_issue_checkin_qr\(text\)/)
  assert.match(sql, /SET DEFAULT\s+translate\(rtrim\(encode\(extensions\.gen_random_bytes\(16\)/)
  assert.match(sql, /GENERATED ALWAYS AS \('https:\/\/app\.uva-in\.nl\/scan\?t=' \|\| token\) STORED/)
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.reissue_checkin_qr\(text\) FROM PUBLIC, anon, authenticated/)
  assert.match(sql, /AFTER INSERT ON public\.partnerships/)
  assert.match(sql, /REVOKE ALL ON TABLE public\.partnership_checkin_tokens FROM PUBLIC, anon, authenticated/)

  const check = readFileSync('supabase/checks/permission-check.sql', 'utf8')
  assert.doesNotMatch(check, /checkin_qr/)
  const adminPage = readFileSync('src/pages/AdminPage.jsx', 'utf8')
  assert.doesNotMatch(adminPage, /CheckinQrPanel/)
})
