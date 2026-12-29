// Error messages: Korean for members, and out of the layout flow so nothing moves.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { englishAuthError, koreanAuthError } from '../src/domain/auth/authRules.js'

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

test('raw error codes and server text never reach the screen', () => {
  // mapAuthError may return the EMAIL_NOT_CONFIRMED code: only for the login step that handles it.
  assert.equal(read('src/hooks/useLogin.js').match(/mapAuthError\(/g).length, 1)
  assert.doesNotMatch(read('src/hooks/useLogin.js'), /setError\(mapAuthError/)
  assert.equal(englishAuthError('Edge Function returned a non-2xx status code', 'Fallback'), 'Fallback')
  assert.equal(englishAuthError('email rate limit exceeded', 'Fallback'), 'Too many attempts. Try again later.')
  assert.equal(englishAuthError('Too many attempts. Please wait before trying again.', 'Fallback'), 'Too many attempts. Try again later.')
  assert.equal(englishAuthError('Email changes are temporarily unavailable.', 'Fallback'), 'Email changes are temporarily unavailable.')
  assert.match(read('src/lib/redemption.js'), /hasKorean\(errorBody\?\.message\)/)
  assert.match(read('src/pages/SettingsPage.jsx'), /if \(hasKorean\(body\?\.message\)\)/)
  assert.match(read('src/pages/AdminPage.jsx'), /if \(hasKorean\(body\?\.message\)\)/)
})

test('failed actions are toasts and box errors share one text design', () => {
  for (const file of ['admin/BugReportsTab', 'admin/CheckinReviewTab', 'BugReportDialog', 'GoodToKnowNotesPanel', 'ReviewModal']) {
    assert.match(read(`src/components/${file}.jsx`), /= useErrorToast\(\)/, file)
  }
  assert.match(read('src/components/feedback/FieldError.jsx'), /className="form-error-text absolute /)
  assert.doesNotMatch(read('src/pages/AdminPage.jsx'), /role="alert" className="rounded-lg bg-red-50/)
})

test('a box with an error is only a red outline with a shake, everywhere', () => {
  const css = read('src/index.css')
  const rule = css.match(/:is\(\.field-invalid\.field-invalid, \[data-field-invalid\]\[data-field-invalid\]\):is\(:focus, :focus-within\) \{([^}]*)\}/)?.[1] || ''
  assert.match(rule, /border-color: #ef4444 !important/)
  assert.match(rule, /box-shadow: 0 0 0 2px #ef4444 !important/)
  assert.match(rule, /outline: none !important/)
  assert.doesNotMatch(rule, /background/)
  for (const file of ['src/pages/AdminPage.jsx', 'src/components/UsernameDialog.jsx', 'src/pages/SettingsPage.jsx']) {
    assert.match(read(file), /INVALID_FIELD_CLASS/, file)
    assert.match(read(file), /useField(Error|Shake)\(/, file)
    assert.doesNotMatch(read(file), /invalidFieldClass|border-red-\d+ (bg-red-50|ring-2)/, file)
  }
  assert.match(read('src/main.jsx'), /markBrowserInvalidFields\(\)/)
})

test('boxes in pop-ups get the same blue outline as on the page', () => {
  const css = read('src/index.css')
  assert.match(css, /:is\(#root, body\) :where\(\s*input:not\(\[type='checkbox'\]\)[\s\S]*?\):focus \{\s*border-color: #2563eb !important;\s*box-shadow: 0 0 0 2px #2563eb !important;/)
  assert.doesNotMatch(css, /#root [^\n]*:has\(> input:focus/)
  // Writing on the drawing board has no box, so no outline either.
  assert.match(read('src/components/scrap/ScrapBoardEditor.jsx'), /overflow-hidden border-none bg-transparent/)
})

test('a wrong password marks the box in the delete-account window', () => {
  const pattern = new RegExp(read('src/pages/SettingsPage.jsx').match(/const aboutPassword = \/(.+)\/\.test/)[1])
  assert.match('비밀번호가 올바르지 않습니다.', pattern)
  assert.doesNotMatch('비밀번호를 확인하지 못했습니다. 자동 확인을 완료한 뒤 다시 시도해 주세요.', pattern)
})

test('a load error never pushes a list, a card or the buttons under the captcha', () => {
  for (const file of ['src/components/admin/BugReportsTab.jsx', 'src/components/admin/CheckinReviewTab.jsx', 'src/pages/AdminPage.jsx', 'src/components/GoodToKnowNotesPanel.jsx']) {
    assert.match(read(file), /const loadErrorToast = \w+\.length > 0 \? loadError : ''/, file)
    assert.match(read(file), /loadError && \w+\.length === 0 \?/, file)
  }
  assert.match(read('src/components/CaptchaChallenge.jsx'), /loadFailed && !reserveSpace \? loadFailedText : ''/)
})

test('note errors are in Korean', () => {
  const panel = read('src/components/GoodToKnowNotesPanel.jsx')
  const body = panel.slice(panel.indexOf('function errorMessage'), panel.indexOf('function NoteAuthorPhoto'))
  const returned = [...body.matchAll(/return t\('([^']+)'\)/g)].map((match) => match[1])
  assert.ok(returned.length >= 6)
  for (const text of returned) assert.match(text, /[가-힣]/)
})

test('login and password messages are out of the layout flow', () => {
  assert.equal(read('src/pages/LoginPage.jsx').match(/className="form-message-slot /g).length, 3)
  assert.match(read('src/pages/ResetPasswordPage.jsx'), /className="form-message-below"/)
  assert.match(read('src/pages/ChangePasswordPage.jsx'), /\{t\(success \|\| fieldError\.text\)\}/)
  assert.match(css, /\.form-message-slot,\n\.form-message-below \{\n {2}position: relative;\n {2}height: 0;/)
})

test('general errors are the shared toast on every sign-in, password, sign-up and settings screen', () => {
  const hook = read('src/hooks/useErrorToast.js')
  assert.match(hook, /text \? toast\.error\(text, options\) : null/)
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
  assert.match(read('src/pages/SettingsPage.jsx'), /className="form-error-text">\{t\(deletePasswordError\)\}/)
})
