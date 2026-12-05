// Login-flow messages appear as toasts, not as text inside the form, so
// sending again never moves the form.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const login = readFileSync('src/pages/LoginPage.jsx', 'utf8')
const hook = readFileSync('src/hooks/useLogin.js', 'utf8')
const reset = readFileSync('src/pages/ResetPasswordPage.jsx', 'utf8')

test('the login page has no inline message text left', () => {
  assert.doesNotMatch(login, /\{error && <p/)
  assert.doesNotMatch(login, /\{resendSuccess && \(/)
  assert.doesNotMatch(login, /\{resetSuccess && \(/)
})

test('login messages go to toasts, with the same wording as before', () => {
  assert.match(login, /if \(error\) toast\.error\(error\)/)
  assert.match(login, /\[error, errorKey, toast\]/)
  assert.match(login, /toast\.success\('비밀번호 재설정 링크를 이메일로 보냈습니다\.'\)/)
  assert.match(login, /'인증 이메일을 다시 보냈습니다\.' : '인증 코드를 다시 보냈습니다\.'/)
})

test('the same error twice still shows a toast each time', () => {
  assert.match(hook, /setErrorState\(\(current\) => \(\{ text, key: current\.key \+ 1 \}\)\)/)
})

test('the 새 비밀번호 설정 page shows its other errors as toasts', () => {
  assert.doesNotMatch(reset, /setError\(|\{error && <p/)
  assert.match(reset, /toast\.error\('비밀번호는 최소 8자 이상이어야 합니다\.'\)/)
})
