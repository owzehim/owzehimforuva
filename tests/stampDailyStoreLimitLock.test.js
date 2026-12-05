// Audit U2-daily-limit-race-stamp-before-claim: a stamp at a 4th store on the
// same day is refused under the same lock claim_redemption_window uses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const sql = readFileSync('supabase/migrations/20261205110000_stamp_daily_store_limit_lock.sql', 'utf8')
const fn = readFileSync('supabase/functions/log-redemption/index.ts', 'utf8')

test('the stamp function takes the check-in day lock before inserting a stamp', () => {
  const lock = sql.indexOf("hashtextextended('checkin-day:' || p_user_id::text || ':' || v_today::text, 0)")
  const insert = sql.indexOf('INSERT INTO public.stamp_card_visits')
  assert.ok(lock > 0 && lock < insert)
})

test('3 other stores used today (check-in or stamp) means daily_store_limit', () => {
  assert.match(sql, /FROM public\.redemptions AS redemption[\s\S]*UNION[\s\S]*FROM public\.stamp_card_visits AS visit[\s\S]*visit\.added_by_admin IS FALSE/)
  assert.match(sql, /IF v_other_stores >= 3 THEN\s*RAISE EXCEPTION 'daily_store_limit'/)
})

test('the earlier "already visited today" check is kept and runs first', () => {
  assert.ok(sql.indexOf('IF v_today_count > 0 THEN') < sql.indexOf("'checkin-day:'"))
})

test('log-redemption answers a stamp-side limit with the daily-limit response', () => {
  assert.match(fn, /catch \(stampError\) \{[\s\S]*?includes\('daily_store_limit'\)[\s\S]*?return dailyStoreLimitResponse\(\)/)
})
