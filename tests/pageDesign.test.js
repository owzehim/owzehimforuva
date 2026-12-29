// Pages that open outside the main app share its design: one loading indicator,
// one back arrow, and result screens laid out like the expired-link screen.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const page = (name) => readFileSync(`src/pages/${name}.jsx`, 'utf8')

test('full-screen loading uses the shared indicator', () => {
  for (const name of ['EmailConfirmedPage', 'ResetPasswordPage']) {
    assert.match(page(name), /<LoadingIndicator fullScreen \/>/)
    assert.doesNotMatch(page(name), /SpinnerGap/)
  }
})

test('the QR check-in keeps its own loading screen', () => {
  assert.match(page('ScanPage'), /멤버십 확인 중…/)
})

test('back buttons use the same arrow', () => {
  for (const name of ['ContentReportPage', 'ThirdPartyLicensesPage', 'ScanPage', 'LegalPage', 'LoginPage']) {
    assert.match(page(name), /<CaretLeft size=\{24\} weight="bold" \/>/)
  }
})

test('email result screens share one layout, with dark mode', () => {
  for (const name of ['EmailConfirmedPage', 'RegistrationPage']) {
    assert.match(page(name), /result-page /)
    assert.match(page(name), /result-primary/)
  }
  assert.match(page('EmailConfirmedPage'), /dark:bg-\[#121212\]/)
})

test('the scan page back arrow stays dark on its always-white screens', () => {
  assert.match(page('ScanPage'), /isLoading && darkMode \? 'text-\[#c7c7cc\]' : 'text-\[#374151\]'/)
  assert.doesNotMatch(page('ScanPage'), /dark:text-\[#c7c7cc\]/)
})

test('the scan result buttons never cover the member details', () => {
  const scan = page('ScanPage')
  const actions = scan.slice(scan.indexOf('{hasResult && ('), scan.indexOf('{state === STATE.CONFIRM && ('))
  assert.match(actions, /홈으로 돌아가기/)
  assert.match(actions, /mt-auto/)
  assert.doesNotMatch(actions, /fixed/)
  assert.match(readFileSync('src/index.css', 'utf8'), /\.scan-error-actions \{\s+flex-direction: row !important;\s+padding-bottom:/)
})

test('failed email screens stay in one column in a desktop window', () => {
  const css = readFileSync('src/index.css', 'utf8')
  const start = css.indexOf(':where(:root.vp-landscape.vp-desktop) {')
  assert.notEqual(start, -1)
  const rule = css.slice(start, start + 600)
  assert.match(rule, /\.registration-email-result-failure,\s+\.email-confirmed-panel\.email-confirmed-error \{/)
  assert.match(rule, /display: block !important/)
})

test('the captcha keeps its flat 300px shape on phones in landscape', () => {
  // Under 300px the widget turns into the tall one, which covered 회원가입.
  assert.match(readFileSync('src/components/CaptchaChallenge.jsx', 'utf8'), /`captcha-widget w-\[300px\]/)
  assert.match(
    readFileSync('src/index.css', 'utf8'),
    /:where\(:root\.vp-landscape\.vp-h600\) \{\s+\.captcha-widget \{\s+max-width: none;/,
  )
})

test('비밀번호 바꾸기 keeps the captcha above the button in landscape, and messages move nothing', () => {
  const css = readFileSync('src/index.css', 'utf8')
  assert.match(readFileSync('src/pages/ChangePasswordPage.jsx', 'utf8'), /settings-password-captcha/)
  assert.match(css, /\.settings-password-fields > \.settings-password-captcha \{\s+position: fixed;/)
  assert.match(css, /\.settings-password-fields > \.settings-password-message \{\s+position: fixed/)
})

test('a login error in landscape hangs under 로그인 and moves nothing', () => {
  const css = readFileSync('src/index.css', 'utf8')
  assert.match(css, /\.login-credential-actions > \.form-message-slot \{\s+position: fixed;/)
  assert.doesNotMatch(css, /\.form-message-slot > p \{\s+position: static/)
})
