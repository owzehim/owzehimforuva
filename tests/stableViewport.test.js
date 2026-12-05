// A portrait phone with the on-screen keyboard open must keep the portrait layout.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { isKeyboardResize, layoutViewportSize, viewportClasses } from '../src/lib/stableViewport.js'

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

test('zooming in on a field does not change the measured size (iOS auto-zoom)', () => {
  // Zoomed in after tapping a 14px field, keyboard open: the window reports
  // the zoomed, keyboard-sized area, which is wider than it is tall.
  const zoomedWindow = { innerWidth: 341, innerHeight: 300 }
  const layout = { clientWidth: 390, clientHeight: 664 }
  assert.deepEqual(layoutViewportSize(layout, zoomedWindow), { width: 390, height: 664 })
  assert.deepEqual(viewportClasses(layoutViewportSize(layout, zoomedWindow)), ['vp-portrait', 'vp-h700', 'vp-h760'])
  // Falls back to the window size when the layout size is not available.
  assert.deepEqual(layoutViewportSize({ clientWidth: 0, clientHeight: 0 }, { innerWidth: 390, innerHeight: 844 }),
    { width: 390, height: 844 })
})

test('the stable viewport measures the layout viewport, not window.innerWidth', () => {
  const source = readFileSync('src/lib/stableViewport.js', 'utf8')
  assert.match(source, /return layoutViewportSize\(document\.documentElement, window\)/)
})

test('a landscape desktop browser window uses the landscape layout at any height', async () => {
  const { viewportClasses, layoutHeight, isDesktopBrowser } = await import('../src/lib/stableViewport.js')
  assert.deepEqual(viewportClasses({ width: 1440, height: 900 }, { desktop: true }),
    ['vp-landscape', 'vp-h600', 'vp-h639', 'vp-h640', 'vp-h660', 'vp-h700', 'vp-h760', 'vp-desktop'])
  assert.equal(layoutHeight({ width: 1440, height: 900 }, true), 600)
  // Touch screens and the installed app keep their real height.
  assert.deepEqual(viewportClasses({ width: 1440, height: 900 }), ['vp-landscape'])
  assert.equal(layoutHeight({ width: 1440, height: 900 }, false), 900)
  // A desktop window taller than wide keeps the portrait layout.
  assert.deepEqual(viewportClasses({ width: 800, height: 1000 }, { desktop: true }), ['vp-portrait', 'vp-desktop'])
  const fakeWindow = (matches) => ({ matchMedia: (query) => ({ matches: matches.includes(query) }) })
  assert.equal(isDesktopBrowser(fakeWindow(['(pointer: fine)', '(hover: hover)', '(display-mode: browser)'])), true)
  assert.equal(isDesktopBrowser(fakeWindow(['(pointer: fine)', '(hover: hover)'])), false, 'installed app')
  assert.equal(isDesktopBrowser(fakeWindow(['(display-mode: browser)'])), false, 'touch screen')
})
