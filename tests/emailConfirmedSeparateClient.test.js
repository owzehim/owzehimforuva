// Security audit 2026-12-04 (U3): a session in an /email-confirmed link must
// not replace or sign out the member's stored app login.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const main = readFileSync('src/lib/supabase.js', 'utf8')
const linkClient = readFileSync('src/lib/emailLinkSupabase.js', 'utf8')
const page = readFileSync('src/pages/EmailConfirmedPage.jsx', 'utf8')

test('the main client never reads a session from the URL', () => {
  assert.match(main, /detectSessionInUrl: false/)
})

test('the email-link client keeps its session in memory under its own key', () => {
  assert.match(linkClient, /persistSession: false/)
  assert.match(linkClient, /storageKey: 'uvain-email-link-auth'/)
  assert.match(linkClient, /detectSessionInUrl: shouldAutoDetectSessionInUrl\(/)
})

test('the page uses only the email-link client', () => {
  assert.doesNotMatch(page, /from '\.\.\/lib\/supabase'/)
  assert.doesNotMatch(page, /[^A-Za-z]supabase\.(auth|functions)\./)
  assert.match(page, /emailLinkSupabase\.auth\.signOut\(\{ scope: 'local' \}\)/)
})
