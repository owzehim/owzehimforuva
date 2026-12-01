// A portrait phone with the on-screen keyboard open must keep the portrait layout.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { isKeyboardResize, viewportClasses } from '../src/lib/stableViewport.js'

test('keyboard opening in portrait is not treated as a new screen size', () => {
  const portrait = { width: 390, height: 844 }
  const withKeyboard = { width: 390, height: 360 }
  assert.equal(isKeyboardResize(portrait, withKeyboard, true), true)
  // Same shrink without a focused text field is a real resize.
  assert.equal(isKeyboardResize(portrait, withKeyboard, false), false)
  // Rotating changes the width: real resize even while typing.
  assert.equal(isKeyboardResize(portrait, { width: 844, height: 340 }, true), false)
  // Browser toolbars hiding/showing are small changes.
  assert.equal(isKeyboardResize(portrait, { width: 390, height: 780 }, true), false)
})

test('stable classes match the old media queries for the stable size', () => {
  assert.deepEqual(viewportClasses({ width: 390, height: 844 }), ['vp-portrait'])
  assert.deepEqual(viewportClasses({ width: 844, height: 390 }),
    ['vp-landscape', 'vp-h600', 'vp-h639', 'vp-h640', 'vp-h660', 'vp-h700', 'vp-h760'])
  assert.deepEqual(viewportClasses({ width: 375, height: 650 }), ['vp-portrait', 'vp-h660', 'vp-h700', 'vp-h760'])
})

test('index.css has no orientation or height media queries (they follow the keyboard)', () => {
  const css = readFileSync('src/index.css', 'utf8')
  for (const line of css.split('\n').filter((l) => l.trimStart().startsWith('@media'))) {
    assert.doesNotMatch(line, /orientation|height/, line)
  }
  assert.match(css, /:where\(:root\.vp-landscape\.vp-h600\)/)
})

test('components use the stable viewport instead of orientation matchMedia', () => {
  for (const file of [
    'src/components/SpotCard.jsx',
    'src/pages/MemberPage.jsx',
    'src/pages/RegistrationPage.jsx',
    'src/components/LandscapeInputFocusGuard.jsx',
  ]) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /matchMedia\(\s*['"`]\(orientation/, file)
  }
  assert.match(readFileSync('src/main.jsx', 'utf8'), /import '\.\/lib\/stableViewport\.js'/)
})
