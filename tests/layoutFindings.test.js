import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const css = read('../src/index.css')
const spotCard = read('../src/components/SpotCard.jsx')

const rule = (selector) => {
  const start = css.indexOf(`${selector} {`)
  assert.ok(start >= 0, `${selector} is missing`)
  return css.slice(start, css.indexOf('}', start))
}

test('login in landscape: the sign-up line takes its own row', () => {
  const prompt = rule('.login-landscape-credentials .login-signup-prompt')
  assert.match(prompt, /grid-row: 6/)
  assert.doesNotMatch(prompt, /position: fixed/)
})

test('event title: shown in full, and the details scroll when it is long', () => {
  assert.doesNotMatch(rule('\n.event-compact-title'), /line-clamp/)
  assert.match(rule('\n.event-compact-details'), /overflow-y: auto/)
})

test('place name: cut to two lines only on the half-open card', () => {
  assert.doesNotMatch(rule('\n.spot-card-title'), /line-clamp/)
  assert.match(rule('\n.spot-card-title.is-clamped'), /-webkit-line-clamp: 2/)
  assert.match(spotCard, /isTitleClamped =\s+spotCardHeightMode === 'full' && isCollapsed/)
})

test('place card: a tall open card scrolls on every portrait screen', () => {
  assert.match(css, /:where\(:root\.vp-portrait\) \{\n\s+\.spot-card-expanded-content \{[^}]*overflow-y: auto/)
  assert.doesNotMatch(spotCard, /maxWidth: 380/)
})

test('admin edit form: a field reached with Tab stops above the button bar', () => {
  assert.match(rule('.admin-edit-popup .admin-edit-scroll:has(.admin-edit-actions)'), /scroll-padding-bottom: 84px/)
})

test('event button: always visible, with the photo card lowered on short phones', () => {
  const memberPage = read('../src/pages/MemberPage.jsx')
  assert.match(memberPage, /eventCollapsedCardHeight = .*var\(--event-card-drop, 0px\)/)
  assert.doesNotMatch(memberPage, /event-compact-participation-button/)
  const portrait = css.slice(css.indexOf(':where(:root.vp-portrait.vp-h700) {'))
  assert.match(portrait, /--event-card-drop: clamp\(\s*56px/)
  assert.doesNotMatch(portrait, /\.event-floating-participation-button \{\s*display: none/)
})
