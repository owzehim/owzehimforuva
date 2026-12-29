// Wrong / mismatched / same-as-old passwords show in Korean under their box,
// which turns red and shakes. With two boxes, only 비밀번호 확인 is marked.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { isSamePasswordError, SAME_PASSWORD_MESSAGE } from '../src/domain/auth/authRules.js'

const read = (file) => readFileSync(file, 'utf8')

test('the same-password error from Supabase Auth gets the approved Korean text', () => {
  assert.equal(SAME_PASSWORD_MESSAGE, '새 비밀번호는 현재 비밀번호와 다르게 설정해 주세요.')
  assert.equal(isSamePasswordError('New password should be different from the old password.'), true)
  assert.equal(isSamePasswordError('same_password'), true)
  assert.equal(isSamePasswordError('Invalid login credentials'), false)
})

test('the red box outline wins over the blue focus outline', () => {
  const css = read('src/index.css')
  assert.match(css, /:is\(#root, body\) :is\(label, div, input, textarea, select\):is\(\.field-invalid\.field-invalid, [^)]*\):is\(:focus, :focus-within\) \{\s*border-color: #ef4444 !important;/)
  // Same thickness as the blue focus outline (2px ring), also when not selected.
  assert.match(css, /:is\(#root, body\) :is\(label, div, input, textarea, select\):is\(\.field-invalid\.field-invalid, [^)]*\),\s*:is\(#root, body\) [^{]*:focus-within\) \{\s*border-color: #ef4444 !important;\s*box-shadow: 0 0 0 2px #ef4444 !important;/)
})

test('login: a wrong password goes under the 비밀번호 box', () => {
  const hook = read('src/hooks/useLogin.js')
  const page = read('src/pages/LoginPage.jsx')
  assert.match(hook, /else if \(mapped === WRONG_CREDENTIALS_MESSAGE\) \{\s*setPasswordError\(mapped\)/)
  assert.match(page, /if \(passwordError\) shakeElement\(passwordFieldRef\.current\)/)
  assert.match(page, /<LoginField label=\{t\('비밀번호'\)\} invalid=\{Boolean\(passwordError\)\}>/)
})

test('login: an empty box shows our message, not the browser bubble', () => {
  const hook = read('src/hooks/useLogin.js')
  const page = read('src/pages/LoginPage.jsx')
  assert.match(page, /<form noValidate onSubmit=\{submitCredentials\}/)
  assert.match(hook, /setPasswordError\('비밀번호를 입력해 주세요\.'\)/)
  // Nothing was sent, so the captcha token is kept.
  assert.equal(page.match(/isCaptchaEnabled && sent !== false\) resetCaptcha\(\)/g).length, 2)
})

test('새 비밀번호 설정: mismatch marks only the 확인 box; same-as-old marks 새 비밀번호', () => {
  const page = read('src/pages/ResetPasswordPage.jsx')
  assert.match(page, /showFieldError\('confirm', '비밀번호가 일치하지 않습니다\.'\)/)
  assert.match(page, /isSamePasswordError\(err\?\.message\)\) showFieldError\('new', SAME_PASSWORD_MESSAGE\)/)
  assert.doesNotMatch(page, /toast\.error\('비밀번호가 일치하지 않습니다\.'\)/)
})

test('Settings 비밀번호 바꾸기: wrong current, same-as-old and mismatch each mark their own box', () => {
  const page = read('src/pages/ChangePasswordPage.jsx')
  assert.match(page, /showFieldError\('current', WRONG_CURRENT_PASSWORD\)/)
  assert.match(page, /showFieldError\('new', SAME_PASSWORD_MESSAGE\)/)
  assert.match(page, /showFieldError\('confirm', copy\.mismatch\)/)
  assert.match(read('src/api/authRepository.js'), /throw new Error\('현재 비밀번호가 올바르지 않습니다\.'\)/)
})

test('registration: only 비밀번호 확인 turns red and shakes when leaving it', () => {
  const page = read('src/pages/RegistrationPage.jsx')
  const confirm = page.slice(page.indexOf('label={t.confirmPassword}'), page.indexOf('label={t.confirmPassword}') + 1400)
  assert.match(confirm, /INVALID_FIELD_CLASS/)
  assert.match(confirm, /onBlur=\{\(event\) => \{[\s\S]*shakeElement\(box\)/)
  const password = page.slice(page.indexOf('<Field label={t.password} id="password">'), page.indexOf('label={t.confirmPassword}'))
  assert.doesNotMatch(password, /INVALID_FIELD_CLASS|shakeElement/)
})
