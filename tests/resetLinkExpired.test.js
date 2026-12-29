// An expired or used password-reset link shows a screen that says so, with a
// button that opens the 비밀번호 재설정 step of the login page.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const page = readFileSync('src/pages/ResetPasswordPage.jsx', 'utf8')
const login = readFileSync('src/hooks/useLogin.js', 'utf8')

test('the reset page shows the expired screen (approved text) when the link is not valid', () => {
  assert.match(page, /if \(!recoveryReady && !loading\) \{/)
  assert.match(page, /링크가 만료되었습니다/)
  assert.match(page, /재설정 링크가 만료되었거나 이미 사용되었습니다\. 새 링크를 요청해 주세요\./)
  assert.match(page, />\s*\{t\('재설정 링크 보내기'\)\}\s*</)
})

test('the link is checked before either screen is shown', () => {
  assert.match(page, /useState\(true\)/)
  assert.match(page, /finally \{\s*if \(active\) setCheckingLink\(false\)/)
  assert.ok(page.indexOf('if (checkingLink)') < page.indexOf('if (!recoveryReady && !loading)'))
})

test('재설정 링크 보내기 opens the login page at the 비밀번호 재설정 step', () => {
  assert.match(page, /navigate\('\/login', \{ replace: true, state: \{ step: 'forgot' \} \}\)/)
  assert.match(login, /location\.state\?\.step === 'forgot' \? 'forgot' : 'credentials'/)
})

test('in portrait, 재설정 링크 보내기 sits where 로그인 sits on the login screen, same size', () => {
  const css = readFileSync('src/index.css', 'utf8')
  assert.match(page, /reset-expired-action mt-8 w-full rounded-full bg-orange-500 py-3 font-semibold/)
  assert.match(page, /isCaptchaEnabled \? '205px' : '120px'/)
  assert.match(css, /\.reset-expired-action \{\s*position: fixed;\s*top: calc\(50dvh \+ \(env\(safe-area-inset-top, 0px\) - env\(safe-area-inset-bottom, 0px\)\) \/ 2 \+ var\(--login-button-offset, 120px\)\);/)
})
