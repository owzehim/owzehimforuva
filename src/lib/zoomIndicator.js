// When the zoom indicator (ZoomViewportMinimap) may appear.

// Below this the page looks fully zoomed out. A pinch back out can end a
// little above 1, and iOS can keep reporting that until the next pinch.
const ZOOMED_IN_FROM = 1.1

export function isZoomedIn({ scale, layoutWidth, visibleWidth }) {
  return Math.min(scale, layoutWidth / visibleWidth) >= ZOOMED_IN_FROM
}

/** True after zooming or moving the zoomed page; false for a tap or a tab switch. */
export function viewChanged(before, after) {
  return !before ||
    Math.abs(after.scale - before.scale) > 0.02 ||
    Math.abs(after.offsetLeft - before.offsetLeft) > 2 ||
    Math.abs(after.offsetTop - before.offsetTop) > 2
}
