// Moves keyboard / screen reader focus to the heading of a newly shown screen,
// so the next Tab continues there. The heading is only a landing point: it
// gets no tab stop and draws no ring.
export function focusHeading(root = document) {
  const heading = root?.querySelector?.('h1')
  if (!heading) return false
  if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1')
  heading.style.outline = 'none'
  heading.focus({ preventScroll: true })
  return true
}
