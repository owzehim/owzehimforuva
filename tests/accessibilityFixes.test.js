import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n')

test('sign-up dropdowns are comboboxes that work from the keyboard', () => {
  const page = read('src/pages/RegistrationPage.jsx')
  assert.match(page, /role="combobox"/)
  assert.match(page, /role="listbox"/)
  assert.match(page, /role="option"/)
  assert.match(page, /aria-activedescendant=/)
  for (const key of ['ArrowDown', 'ArrowUp', 'Enter', 'Escape']) assert.ok(page.includes(`'${key}'`), key)
})

test('the membership card, place photos and sheet handles are real buttons', () => {
  assert.match(read('src/pages/MemberPage.jsx'), /<button[^>]*?className="membership-card-flip-button/s)
  const card = read('src/components/SpotCard.jsx')
  assert.match(card, /className="spot-card-handle /)
  assert.match(card, /<button\s+type="button"[^>]*?className="spot-card-short-photo-thumbnail/s)
  assert.match(card, /returnFocusToMarker\(\)/)
})

test('errors and messages with a button stay until dismissed', () => {
  const provider = read('src/components/feedback/FeedbackProvider.jsx')
  assert.match(provider, /const staysOpen = \(type, action\) => Boolean\(action\) \|\| type === 'error' \|\| type === 'warning'/)
  assert.match(provider, /if \(!staysOpen\(type, options\.action\)\) \{\n\s*timers\.current\.set/)
  assert.match(provider, /aria-label=\{t\('알림 닫기'\)\}/)
})

test('a kept retry message is cleared before a new save', () => {
  const admin = read('src/pages/AdminPage.jsx')
  assert.equal(admin.match(/const handleSave = async \(\) => \{\n\s*toast\.clearActions\(\)/g)?.length, 2)
  assert.equal(admin.match(/const resetForm = \(\) => \{\n\s*toast\.clearActions\(\)/g)?.length, 2)
})

test('admin formatting works by click and photos can move without dragging', () => {
  const admin = read('src/pages/AdminPage.jsx')
  assert.doesNotMatch(admin, /onMouseDown=\{\(e\) => \{/)
  assert.match(admin, /onClick=\{\(\) => exec\('bold'\)\}/)
  assert.match(admin, /앞으로 이동/)
  assert.match(admin, /뒤로 이동/)
})

test('every page has a name and a page change moves focus to its heading', () => {
  const announcer = read('src/components/RouteAnnouncer.jsx')
  assert.match(read('src/App.jsx'), /<BrowserRouter>\n\s*<RouteAnnouncer \/>/)
  assert.match(announcer, /document\.title = /)
  assert.match(announcer, /focusHeading\(\)/)
  const routes = [...read('src/App.jsx').matchAll(/path="(\/[^"*:]*)"/g)].map((match) => match[1])
  const unnamed = routes.filter((path) => !announcer.includes(`'${path}':`))
  assert.deepEqual(unnamed.filter((path) => !['/', '/public', '/member'].includes(path)), [])
})

test('the check-in result is announced and motion follows the device setting', () => {
  assert.match(read('src/pages/ScanPage.jsx'), /<p role="status" className="sr-only">/)
  assert.match(read('src/index.css'), /\.scan-recording-dot \{\n\s*animation: none !important;/)
})
