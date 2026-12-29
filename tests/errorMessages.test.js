// Error messages: Korean for members, and out of the layout flow so nothing moves.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { koreanAuthError } from '../src/domain/auth/authRules.js'

const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n')
const css = read('src/index.css')

test('server errors are never shown in English by koreanAuthError', () => {
  assert.equal(koreanAuthError('Failed to fetch'), '인터넷 연결을 확인한 뒤 다시 시도해 주세요.')
  assert.equal(koreanAuthError('Too many attempts. Please wait before trying again.'), '시도 횟수가 많습니다. 잠시 후 다시 시도해 주세요.')
  for (const message of ['Email not confirmed', 'Database error saving new user', '', undefined]) {
    assert.equal(koreanAuthError(message), '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.')
  }
  assert.equal(koreanAuthError('이미 한국어인 안내'), '이미 한국어인 안내')
})

test('note errors are in Korean', () => {
  const panel = read('src/components/GoodToKnowNotesPanel.jsx')
  const body = panel.slice(panel.indexOf('function errorMessage'), panel.indexOf('function NoteAuthorPhoto'))
  const returned = [...body.matchAll(/return '([^']+)'/g)].map((match) => match[1])
  assert.ok(returned.length >= 6)
  for (const text of returned) assert.match(text, /[가-힣]/)
})

test('login and password messages are out of the layout flow', () => {
  assert.equal(read('src/pages/LoginPage.jsx').match(/className="form-message-slot /g).length, 3)
  assert.match(read('src/pages/ResetPasswordPage.jsx'), /className="form-message-below"/)
  assert.match(read('src/pages/ChangePasswordPage.jsx'), /\{success \|\| fieldError\.text\}/)
  assert.match(css, /\.form-message-slot,\n\.form-message-below \{\n {2}position: relative;\n {2}height: 0;/)
})

test('general errors are the shared toast on every sign-in, password, sign-up and settings screen', () => {
  const hook = read('src/hooks/useErrorToast.js')
  assert.match(hook, /text \? toast\.error\(text\) : null/)
  for (const file of [
    'src/hooks/useLogin.js',
    'src/pages/RegistrationPage.jsx',
    'src/pages/EmailConfirmedPage.jsx',
    'src/pages/ResetPasswordPage.jsx',
    'src/pages/ChangePasswordPage.jsx',
    'src/pages/SettingsPage.jsx',
    'src/pages/LegalConsentPage.jsx',
  ]) {
    assert.match(read(file), /= useErrorToast\(\)/, file)
  }
  assert.doesNotMatch(read('src/pages/RegistrationPage.jsx'), /errorBanner/)
})

test('sign-up and delete-account errors about a box share one design and move nothing', () => {
  const signUp = read('src/pages/RegistrationPage.jsx')
  assert.match(signUp, /form-message-below registration-age-message/)
  assert.match(signUp, /form-error-text registration-mismatch-message/)
  assert.match(css, /\.registration-mismatch-message \{\n {2}position: absolute;/)
  assert.match(read('src/pages/SettingsPage.jsx'), /className="form-error-text">\{deletePasswordError\}/)
})
