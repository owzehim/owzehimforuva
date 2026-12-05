// Security audit 2026-12-04 (C-review-archived-partner-server-gap): the review
// trigger refuses reviews for a store whose places are all archived.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const sql = readFileSync('supabase/migrations/20261205120000_reviews_block_archived_store.sql', 'utf8')

test('reviews of an archived store are refused in the trigger', () => {
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.enforce_daily_review_limit\(\)/)
  assert.match(sql, /place\.is_archived IS TRUE[\s\S]*?AND NOT EXISTS[\s\S]*?place\.is_archived IS NOT TRUE[\s\S]*?RAISE EXCEPTION 'reviews are closed for an archived store'/)
})

test('the archive check runs after the visit check and keeps the existing rules', () => {
  assert.ok(sql.indexOf("'review must match a valid visit'") < sql.indexOf("'reviews are closed for an archived store'"))
  assert.match(sql, /'only active members can review a visit'/)
  assert.match(sql, /'one review per restaurant per visit day'/)
})
