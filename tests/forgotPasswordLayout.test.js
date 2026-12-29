// 비밀번호 재설정 (forgot step of the login page): messages under the email box
// that move nothing, a green box after sending, the login screen's layout in
// portrait, and no toasts anywhere in the login flow.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const login = readFileSync('src/pages/LoginPage.jsx', 'utf8')
const reset = readFileSync('src/pages/ResetPasswordPage.jsx', 'utf8')
const css = readFileSync('src/index.css', 'utf8')

test('the login flow and the 새 비밀번호 설정 page use no toasts', () => {
  for (const source of [login, reset]) {
    assert.doesNotMatch(source, /useFeedback|toast\./)
  }
  assert.match(reset, /<p role="alert" className="text-sm text-red-500">\{error \|\| fieldError\.text\}<\/p>/)
  assert.match(login, /인증 코드를 다시 보냈습니다\./)
  assert.match(login, /인증 이메일을 다시 보냈습니다\./)
})

test('the forgot step has the approved sub header', () => {
  assert.match(login, /가입하신 이메일을 입력하시면 새 비밀번호를 설정할 수 있는 링크를 보내드립니다\./)
})

test('sending the link turns the email box green and shows the message under it', () => {
  assert.match(login, /valid=\{!error && resetSuccess\}/)
  assert.match(login, /field-success-text login-forgot-message/)
  assert.match(css, /\.field-valid\.field-valid,[\s\S]*?box-shadow: 0 0 0 2px #16a34a !important;/)
})

test('messages under the email box are taken out of the flow', () => {
  assert.match(css, /\.login-forgot-message \{\s*position: absolute;\s*top: 100%;/)
})

test('재설정 링크 보내기 matches the public page 로그인 button', () => {
  assert.match(login, /login-forgot-submit mt-5 w-full rounded-full bg-orange-500 py-3\.5 text-sm font-semibold/)
})

test('portrait forgot step uses the login grid', () => {
  assert.match(css, /\.login-landscape-forgot \.login-forgot-email \{\s*grid-row: 2;[\s\S]*?margin: 33px 0;/)
  assert.match(css, /\.login-landscape-forgot \.login-forgot-actions \{\s*grid-row: 3;/)
})
