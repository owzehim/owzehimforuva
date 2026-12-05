// Security audit 2026-12-04 (U1-password-only-session-password-change-lockout):
// a password change through Supabase Auth needs a one-time permission that
// only a session with email proof can get.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const migration = readFileSync('supabase/migrations/20261205130000_password_change_guard.sql', 'utf8')
const fn = readFileSync('supabase/functions/allow-password-change/index.ts', 'utf8')
const repo = readFileSync('src/api/authRepository.js', 'utf8')
const config = readFileSync('supabase/config.toml', 'utf8')

test('the trigger guards only real password changes made by Supabase Auth', () => {
  assert.match(migration, /BEFORE UPDATE OF encrypted_password ON auth\.users/)
  assert.match(migration, /NEW\.encrypted_password IS NOT DISTINCT FROM OLD\.encrypted_password/)
  assert.match(migration, /coalesce\(OLD\.encrypted_password, ''\) = ''/)
  assert.match(migration, /session_user IS DISTINCT FROM 'supabase_auth_admin'/)
})

test('the permission is used up and must not be expired', () => {
  assert.match(migration, /DELETE FROM public\.password_change_grants[\s\S]*?RETURNING grant_row\.expires_at/)
  assert.match(migration, /bool_or\(taken\.expires_at > now\(\)\)/)
  assert.match(migration, /RAISE EXCEPTION 'password change requires a verified session'/)
})

test('members cannot write permissions themselves', () => {
  assert.match(migration, /REVOKE ALL ON TABLE public\.password_change_grants FROM PUBLIC, anon, authenticated/)
  assert.match(migration, /ENABLE ROW LEVEL SECURITY/)
})

test('the function grants only to a full app login or a recent reset-link session', () => {
  assert.match(fn, /hasVerifiedAppLogin\(accessToken, user\.id\) &&\s*await hasActiveDeviceSession\(admin, user\.id, accessToken\)/)
  assert.match(fn, /isEmailLinkSession\(accessToken\) &&\s*hasRecentRecoveryRequest\(/)
  assert.match(fn, /\['otp', 'recovery', 'magiclink'\]\.includes/)
  assert.match(fn, /if \(!fullAppLogin && !resetLink\) return jsonResponse\(\{ error: 'Forbidden' \}, 403/)
  assert.ok(fn.indexOf("return jsonResponse({ error: 'Forbidden' }") < fn.indexOf("from('password_change_grants').upsert"))
  assert.match(config, /\[functions\.allow-password-change\]\s*enabled = true\s*verify_jwt = true/)
})

test('both password change paths ask for the permission before updateUser', () => {
  const recovery = repo.slice(repo.indexOf('export async function updatePasswordFromRecovery'))
  assert.ok(recovery.indexOf('allowPasswordChange(') < recovery.indexOf('passwordRecoverySupabase.auth.updateUser'))
  const settings = repo.slice(repo.indexOf('export async function updatePassword('))
  assert.ok(settings.indexOf('signInWithPassword') < settings.indexOf('allowPasswordChange('))
  assert.ok(settings.indexOf('allowPasswordChange(') < settings.indexOf('verifier.auth.updateUser'))
  assert.match(repo, /functions\.invoke\('allow-password-change'/)
})
