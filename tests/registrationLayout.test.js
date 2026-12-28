import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const start = css.indexOf(':where(:root.vp-portrait, :root:not(.vp-h600)) {')
const stacked = css.slice(start, css.indexOf('\n}\n', start))

test('sign-up: a step taller than the screen scrolls', () => {
  assert.ok(start > 0)
  assert.match(stacked, /\.registration-step \{[^}]*overflow-y: auto/)
})

test('sign-up: the button follows the fields instead of covering them', () => {
  assert.match(stacked, /:is\(\.registration-next-action, \.registration-account-submit-action\) \{\s*position: relative !important/)
})

test('sign-up: the profile photo stays in the form in landscape', () => {
  assert.match(css, /\.registration-account-profile-slot \{[^}]*position: static !important/)
  assert.doesNotMatch(css, /\.registration-account-profile-slot \{[^}]*position: fixed/)
})

test('sign-up: Faculty is placed with the other fields in landscape', () => {
  assert.doesNotMatch(css, /\n {2}\.registration-academic-step \.registration-major-field/)
})
