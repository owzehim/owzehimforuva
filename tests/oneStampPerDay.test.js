// Stamp cards: at most one stamp per member, store and day from check-ins.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(path, 'utf8')
const sql = read('supabase/migrations/20261203100000_one_stamp_per_store_per_day.sql')

test('an earlier check-in at the same store today means no new stamp', () => {
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.record_member_stamp_visit\(\s*p_user_id uuid,\s*p_restaurant_id uuid\s*\)/)
  assert.match(sql, /FROM public\.redemptions AS redemption[\s\S]*redemption\.user_id = p_user_id[\s\S]*redemption\.store_id IN \(place\.partnership_id, p_restaurant_id::text\)[\s\S]*AT TIME ZONE 'Europe\/Amsterdam'\)::date =\s+\(v_now AT TIME ZONE 'Europe\/Amsterdam'\)::date/)
  // the earlier-stamp check is still there, and both lead to "already stamped"
  assert.match(sql, /visit\.added_by_admin IS FALSE/)
  assert.ok(sql.indexOf('FROM public.redemptions AS redemption') < sql.indexOf('IF v_today_count > 0 THEN'))
  // a waiting reward is still reported first, so it can be used on a second scan
  assert.ok(sql.indexOf('IF v_pending THEN') < sql.indexOf('FROM public.redemptions AS redemption'))
  assert.match(sql, /pg_advisory_xact_lock/)
})

test('the stamp is recorded before the new check-in row, so only earlier check-ins count', () => {
  const fn = read('supabase/functions/log-redemption/index.ts')
  assert.ok(fn.indexOf('recordStampCardVisit(admin, user.id, storeId)') < fn.indexOf("'claim_redemption_window'"))
})

test('scan success shows the Phosphor check icon', () => {
  const page = read('src/pages/ScanPage.jsx')
  assert.match(page, /<Check size=\{40\} weight="bold"/)
  assert.doesNotMatch(page, />✓</)
})
