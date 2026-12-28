import test from 'node:test'
import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { getSessionId, hasAppAccessClaim, mapAuthError, validateOtpInput } from '../src/domain/auth/authRules.js'

function tokenFor(claims) {
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url')
  return 'header.' + payload + '.signature'
}

test('reads the stable session_id from access tokens', () => {
  const firstToken = tokenFor({ session_id: 'login-session-1', app_access: true, exp: 100 })
  const refreshedToken = tokenFor({ session_id: 'login-session-1', app_access: true, exp: 200 })

  assert.equal(getSessionId(firstToken), 'login-session-1')
  assert.equal(getSessionId(refreshedToken), 'login-session-1')
  assert.equal(hasAppAccessClaim(refreshedToken), true)
})

test('returns null for tokens without a session_id or with malformed claims', () => {
  assert.equal(getSessionId(tokenFor({ app_access: true })), null)
  assert.equal(getSessionId('not-a-jwt'), null)
  assert.equal(hasAppAccessClaim('not-a-jwt'), false)
})

test('login errors are in Korean and say what to do next', () => {
  const badCode = '인증 코드가 맞지 않거나 만료되었습니다. 다시 확인하거나 새 코드를 받아 주세요.'
  const tooMany = '시도 횟수가 많습니다. 잠시 후 다시 시도해 주세요.'
  const offline = '인터넷 연결을 확인한 뒤 다시 시도해 주세요.'
  assert.equal(mapAuthError('Token has expired or is invalid'), badCode)
  assert.equal(mapAuthError('email rate limit exceeded'), tooMany)
  assert.equal(mapAuthError('For security purposes, you can only request this after 42 seconds.'), tooMany)
  assert.equal(mapAuthError('Failed to fetch'), offline)
  assert.equal(mapAuthError('Load failed'), offline)
  assert.equal(mapAuthError('Unexpected failure'), '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.')
  assert.equal(mapAuthError('이미 안내된 문구입니다.'), '이미 안내된 문구입니다.')
  assert.equal(validateOtpInput(''), '인증 코드를 입력해 주세요.')
  assert.equal(validateOtpInput('12'), '인증 코드 6자리를 입력해 주세요.')
  assert.equal(validateOtpInput('123456'), '')
})
