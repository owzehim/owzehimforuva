// Screen size that ignores the on-screen keyboard.
//
// Some phone browsers (and installed PWAs) shrink the page height while the
// keyboard is open. A portrait phone then reports a viewport wider than it is
// tall, so `@media (orientation: landscape)` and `(max-height: …)` rules switch
// the whole screen to the landscape layout while the member is typing.
//
// This module keeps the last size seen while no keyboard was open and writes it
// to <html> as classes. CSS uses those classes instead of orientation/height
// media queries, and components use viewportMatches() instead of matchMedia().
//
//   vp-landscape | vp-portrait          stable orientation
//   vp-h600, vp-h639, vp-h640,          stable height <= that many CSS px
//   vp-h660, vp-h700, vp-h760
//   vp-desktop                          desktop browser window (mouse, not installed)
//
// A desktop browser window that is wider than tall uses the landscape layout
// (the one phones use on their side), whatever its height: its layout height
// counts as at most DESKTOP_LANDSCAPE_HEIGHT. Touch screens and the installed
// app keep the real height.

export const VIEWPORT_CHANGE_EVENT = 'uvain:viewportchange'
const HEIGHT_STEPS = [600, 639, 640, 660, 700, 760]
export const DESKTOP_LANDSCAPE_HEIGHT = 600
// A keyboard takes far more than this; browser toolbars that hide and show take less.
const KEYBOARD_MIN_HEIGHT_PX = 120
const TEXT_INPUT_TYPES = new Set(['email', 'number', 'password', 'search', 'tel', 'text', 'url', 'date', 'time', 'datetime-local', 'month', 'week'])

let stable = null

/**
 * The layout viewport size. window.innerWidth/innerHeight follow zoom on iOS
 * Safari: tapping a field with text under 16px zooms the page in, the
 * reported width shrinks, and the old check took that for a real resize and
 * switched a portrait phone to the landscape layout (first tap only, because
 * the page stays zoomed). documentElement.clientWidth/clientHeight do not
 * change with zoom.
 */
export function layoutViewportSize(root, win) {
  const width = root?.clientWidth || win.innerWidth
  const height = root?.clientHeight || win.innerHeight
  return { width, height }
}

function currentSize() {
  return layoutViewportSize(document.documentElement, window)
}

function isTextEntryFocused() {
  const element = document.activeElement
  if (!(element instanceof HTMLElement)) return false
  if (element.isContentEditable || element instanceof HTMLTextAreaElement) return true
  return element instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(element.type)
}

/** True when the size change looks like the keyboard opening, not a real resize. */
export function isKeyboardResize(previous, next, textEntryFocused) {
  if (!previous || !textEntryFocused) return false
  return Math.abs(next.width - previous.width) <= 2 &&
    next.height < previous.height - KEYBOARD_MIN_HEIGHT_PX
}

/** Mouse-driven browser tab, not the installed app and not a touch screen. */
export function isDesktopBrowser(win = typeof window === 'undefined' ? undefined : window) {
  const matches = (query) => Boolean(win?.matchMedia?.(query).matches)
  return matches('(pointer: fine)') && matches('(hover: hover)') && matches('(display-mode: browser)')
}

/** Height the layout rules use: a landscape desktop window counts as a short screen. */
export function layoutHeight({ width, height }, desktop = false) {
  return desktop && width > height ? Math.min(height, DESKTOP_LANDSCAPE_HEIGHT) : height
}

export function viewportClasses({ width, height }, { desktop = false } = {}) {
  const classes = [width > height ? 'vp-landscape' : 'vp-portrait']
  const ruleHeight = layoutHeight({ width, height }, desktop)
  for (const step of HEIGHT_STEPS) if (ruleHeight <= step) classes.push(`vp-h${step}`)
  if (desktop) classes.push('vp-desktop')
  return classes
}

function apply() {
  const root = document.documentElement
  const next = viewportClasses(stable, { desktop: isDesktopBrowser() })
  const managed = [...root.classList].filter((name) => name.startsWith('vp-'))
  if (managed.length === next.length && next.every((name) => root.classList.contains(name))) return
  root.classList.remove(...managed)
  root.classList.add(...next)
  window.dispatchEvent(new CustomEvent(VIEWPORT_CHANGE_EVENT, { detail: { ...stable } }))
}

function update() {
  const next = currentSize()
  if (!isKeyboardResize(stable, next, isTextEntryFocused())) stable = next
  apply()
}

/** The screen size without the keyboard. */
export function getStableViewport() {
  if (typeof window === 'undefined') return { width: 390, height: 844 }
  return stable ?? currentSize()
}

/**
 * Same idea as matchMedia('(orientation: …) and (max-height: …) and (max-width: …)'),
 * but against the size without the keyboard.
 */
export function viewportMatches({ orientation, maxHeight, maxWidth, pointer } = {}) {
  const { width, height } = getStableViewport()
  if (orientation === 'landscape' && !(width > height)) return false
  if (orientation === 'portrait' && width > height) return false
  if (maxHeight != null && layoutHeight({ width, height }, isDesktopBrowser()) > maxHeight) return false
  if (maxWidth != null && width > maxWidth) return false
  if (pointer && typeof window !== 'undefined' && !window.matchMedia(`(pointer: ${pointer})`).matches) return false
  return true
}

/** Call `listener` when the stable size changes class (orientation or height step). */
export function onStableViewportChange(listener) {
  window.addEventListener(VIEWPORT_CHANGE_EVENT, listener)
  return () => window.removeEventListener(VIEWPORT_CHANGE_EVENT, listener)
}

export function startStableViewport() {
  if (typeof window === 'undefined' || stable) return
  stable = currentSize()
  apply()
  window.addEventListener('resize', update)
  window.visualViewport?.addEventListener('resize', update)
  window.screen?.orientation?.addEventListener?.('change', update)
  window.addEventListener('orientationchange', update)
  // When the keyboard closes the field usually loses focus first; check again once it has.
  document.addEventListener('focusout', () => window.setTimeout(update, 400), true)
}

/**
 * Drop-in for window.matchMedia(query) where the query is about orientation or
 * height: `.matches` and 'change' listeners follow the stable viewport, and a
 * listener runs only when this query's own result flips.
 */
export function stableViewportQuery(conditions) {
  const listeners = new Map()
  return {
    get matches() { return viewportMatches(conditions) },
    addEventListener(type, listener) {
      if (type !== 'change' || listeners.has(listener)) return
      let last = viewportMatches(conditions)
      const wrapped = () => {
        const next = viewportMatches(conditions)
        if (next === last) return
        last = next
        listener({ matches: next })
      }
      listeners.set(listener, wrapped)
      window.addEventListener(VIEWPORT_CHANGE_EVENT, wrapped)
    },
    removeEventListener(type, listener) {
      const wrapped = listeners.get(listener)
      if (type !== 'change' || !wrapped) return
      window.removeEventListener(VIEWPORT_CHANGE_EVENT, wrapped)
      listeners.delete(listener)
    },
  }
}

// Starts on import (src/main.jsx imports this before the app renders).
startStableViewport()
