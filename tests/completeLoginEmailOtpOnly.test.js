// Audit U1-complete-login-accepts-any-otp-amr: only an email code may finish
// login; an 'otp' session from a phone or pending phone change is refused.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const source = readFileSync('supabase/functions/complete-login/index.ts', 'utf8')

test('a user with a phone or pending phone cannot complete login', () => {
  assert.match(source, /function hasPhone\([\s\S]*?user\.phone[\s\S]*?user\.new_phone/)
  assert.match(source, /if \(hasPhone\(otpUser\) \|\| hasPhone\(passwordUser\)\) \{\s*return json\(\{ success: false[^}]*\}, 401\)/)
})

test('the phone check runs before the verified session is recorded', () => {
  assert.ok(source.indexOf('hasPhone(otpUser)') < source.indexOf("from('login_otp_verified_sessions')"))
})
