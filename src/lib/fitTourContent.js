// Below this the picture is too small to understand; the text scrolls instead.
const MIN_DEMO_HEIGHT_PX = 120

/**
 * Keeps an app guide slide's text fully visible in portrait. The space left
 * depends on the notch, home bar, text size and language, so it is measured:
 * the picture shrinks only as much as the text needs, and only if that is not
 * enough does the slide scroll. `bottomGap` (px) stays free below the text.
 */
export function fitTourContent(region, topOffset, bottomGap = 0) {
  const layout = region.querySelector('.welcome-tour-slide-layout')
  const shell = region.querySelector('.welcome-tour-demo-shell')
  const demo = shell?.firstElementChild

  // The usual lower position, but never into the space kept below the text.
  const place = () => {
    layout.style.transform = 'none'
    const below = region.getBoundingClientRect().bottom - layout.getBoundingClientRect().bottom
    layout.style.transform = `translateY(min(${topOffset}, ${below - bottomGap}px))`
  }

  const fit = () => {
    // Start again from the stylesheet's own sizes.
    region.style.overflowY = ''
    region.style.justifyContent = ''
    layout.style.transform = `translateY(${topOffset})`
    if (demo) {
      shell.style.height = ''
      demo.style.transform = ''
      demo.style.transformOrigin = ''
    }
    // Side by side in landscape, so the picture takes no height from the text.
    if (window.matchMedia('(orientation: landscape)').matches) return

    const spare = region.clientHeight - layout.offsetHeight - bottomGap
    if (spare >= 0) {
      place()
      return
    }

    if (demo) {
      const height = shell.offsetHeight
      const fitted = Math.min(height, Math.max(MIN_DEMO_HEIGHT_PX, height + spare))
      const matrix = window.getComputedStyle(demo).transform
      const scale = matrix === 'none' ? 1 : new DOMMatrix(matrix).a
      shell.style.height = `${fitted}px`
      demo.style.transform = `scale(${(scale * fitted) / height})`
      demo.style.transformOrigin = 'top center'
    }
    if (layout.offsetHeight > region.clientHeight) {
      region.style.overflowY = 'auto'
      region.style.justifyContent = 'flex-start'
      layout.style.transform = 'none'
      return
    }
    place()
  }

  fit()
  const observer = new ResizeObserver(fit)
  observer.observe(region)
  observer.observe(region.querySelector('.welcome-tour-copy'))
  return () => observer.disconnect()
}
