// The app guide's text must stay fully visible: the picture gives up height first.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fitTourContent } from '../src/lib/fitTourContent.js'

// A slide whose height is its picture plus its text, like the real one.
function guide({ room, textHeight, pictureHeight = 360, landscape = false, bottomGap = 0 }) {
  const demo = { style: {} }
  const shell = {
    style: {},
    firstElementChild: demo,
    get offsetHeight() { return this.style.height ? parseFloat(this.style.height) : pictureHeight },
  }
  const layout = { style: {}, get offsetHeight() { return shell.offsetHeight + textHeight }, getBoundingClientRect: () => ({ bottom: (room + layout.offsetHeight) / 2 }) }
  const parts = {
    '.welcome-tour-slide-layout': layout,
    '.welcome-tour-demo-shell': shell,
    '.welcome-tour-copy': {},
  }
  const region = { style: {}, clientHeight: room, getBoundingClientRect: () => ({ bottom: room }), querySelector: (selector) => parts[selector] }
  globalThis.window = {
    matchMedia: () => ({ matches: landscape }),
    getComputedStyle: () => ({ transform: 'none' }),
  }
  globalThis.ResizeObserver = class { observe() {} disconnect() {} }
  fitTourContent(region, '24px', bottomGap)
  return { region, layout, shell, demo }
}

test('a guide slide that fits keeps its full-size picture', () => {
  const { region, shell, demo } = guide({ room: 600, textHeight: 200 })
  assert.equal(shell.style.height, '')
  assert.equal(demo.style.transform, '')
  assert.equal(region.style.overflowY, '')
})

test('the picture shrinks by exactly what the text needs', () => {
  const { region, layout, shell, demo } = guide({ room: 500, textHeight: 200 })
  assert.equal(shell.style.height, '300px')
  assert.equal(demo.style.transform, `scale(${300 / 360})`)
  assert.equal(layout.offsetHeight, region.clientHeight)
  assert.equal(region.style.overflowY, '')
})

test('a gap can be kept below the text', () => {
  const { region, layout, shell } = guide({ room: 500, textHeight: 200, bottomGap: 12 })
  assert.equal(shell.style.height, '288px')
  assert.equal(region.clientHeight - layout.offsetHeight, 12)
  // Moved up from the centre, so the whole gap is below the text.
  assert.equal(layout.style.transform, 'translateY(min(24px, -6px))')
})

test('the slide scrolls when the text does not fit even with a small picture', () => {
  const { region, shell } = guide({ room: 250, textHeight: 200 })
  assert.equal(shell.style.height, '120px')
  assert.equal(region.style.overflowY, 'auto')
  assert.equal(region.style.justifyContent, 'flex-start')
})

test('landscape keeps its own layout', () => {
  const { region, shell } = guide({ room: 250, textHeight: 200, landscape: true })
  assert.equal(shell.style.height, '')
  assert.equal(region.style.overflowY, '')
})

test('the app guide uses the fit on every slide', () => {
  assert.match(
    readFileSync('src/pages/MemberPage.jsx', 'utf8'),
    /return fitTourContent\(tourContentRef\.current, TOUR_CONTENT_TOP_OFFSET, isLast \? 12 : 0\)\s+\}, \[index, isLast\]\)/,
  )
})
