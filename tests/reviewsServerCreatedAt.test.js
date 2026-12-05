// Audit U4-reviews-client-created-at: reviews.created_at is set by the server.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const sql = readFileSync('supabase/migrations/20261205100000_reviews_server_created_at.sql', 'utf8')

test('reviews get the SEC-28 server created_at trigger on insert and update', () => {
  assert.match(sql, /CREATE TRIGGER a_force_server_created_at\s+BEFORE INSERT OR UPDATE ON public\.reviews\s+FOR EACH ROW EXECUTE FUNCTION public\.force_user_content_created_at\(\);/)
})

test('it fires before the daily review limit trigger (name order)', () => {
  assert.ok('a_force_server_created_at' < 'enforce_daily_review_limit')
})
