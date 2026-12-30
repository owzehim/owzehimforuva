// Interface review: reduced motion, Korean control names, tap areas, readable text.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n')

test('sliding panels follow the reduce-motion setting', () => {
  for (const path of [
    'src/components/ReviewModal.jsx',
    'src/components/ProfilePhotoSheet.jsx',
    'src/components/UpdatePrompt.jsx',
    'src/components/feedback/FeedbackProvider.jsx',
    'src/components/scrap/ScrapBoardFullscreen.jsx',
    'src/features/stampCard/components/StampCardMini.jsx',
    'src/features/stampCard/components/StampCardEditPanel.jsx',
    'src/features/stampCard/components/StampCardMemberPanel.jsx',
  ]) assert.match(read(path), /slide-motion/, path)
})

test('controls on Korean screens have Korean names', () => {
  for (const path of [
    'src/pages/MemberPage.jsx',
    'src/pages/SettingsPage.jsx',
    'src/pages/LoginPage.jsx',
    'src/components/EventListPreview.jsx',
    'src/components/ThemeToggle.jsx',
  ]) assert.doesNotMatch(read(path), /aria-label=(?:"|\{`)[A-Z][a-z]+ ?[a-z$]/, path)
})

test('admin row actions are at least 44px in both directions', () => {
  const page = read('src/pages/AdminPage.jsx')
  const actions = page.match(/className="[^"]*hover:underline whitespace-nowrap"/g)
  assert.equal(actions.length, 10)
  for (const action of actions) assert.match(action, /min-h-11 min-w-11/)
})

test('bottom tabs keep home-indicator room in the installed app but not in a browser tab', () => {
  const css = read('src/index.css')
  assert.match(css, /:root \{[^}]*--bottom-tab-padding: clamp\(28px, 9\.8vw, 42px\)/)
  assert.match(css, /@media \(display-mode: browser\) \{\s*:root \{\s*--bottom-tab-padding: clamp\(6px, env\(safe-area-inset-bottom, 0px\), 34px\)/)
  for (const page of ['MemberPage', 'PublicPage']) assert.match(read(`src/pages/${page}.jsx`), /var\(--bottom-tab-padding\)/)
})

test('로그인 has the same text size and browser position on the public page and the login screen', () => {
  const publicPage = read('src/pages/PublicPage.jsx')
  const loginPage = read('src/pages/LoginPage.jsx')
  assert.match(publicPage, /max-w-\[368px\] rounded-full bg-orange-500 py-3 text-base font-semibold/)
  for (const page of [publicPage, loginPage]) {
    assert.match(page, /login-button-anchor phone-app-shell/)
    assert.match(page, /'--login-button-offset': isCaptchaEnabled \? '205px' : '120px'/)
  }
  const css = read('src/index.css')
  assert.match(css, /@media \(display-mode: browser\) and \(max-width: 600px\)/)
  assert.match(css, /--login-button-top: calc\(100dvh - var\(--login-button-lift\) - var\(--public-tab-padding\)\)/)
})

test('the captcha widget adds no text-line gap, so 로그인 stays put when it appears', () => {
  assert.match(read('src/components/CaptchaChallenge.jsx'), /ref=\{containerRef\} className=\{`captcha-widget w-\[300px\] max-w-full shrink-0 leading-\[0\]/)
})
