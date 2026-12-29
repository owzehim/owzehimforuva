// Short side-to-side shake for a form box with an error. Uses the Web Animations API so it restarts on every call.
// Skipped when the member asked the system to reduce motion.

const SHAKE_FRAMES = [
  { transform: 'translateX(0)' },
  { transform: 'translateX(-6px)' },
  { transform: 'translateX(6px)' },
  { transform: 'translateX(-4px)' },
  { transform: 'translateX(4px)' },
  { transform: 'translateX(0)' },
]

export function shakeElement(element) {
  if (!element || typeof element.animate !== 'function') return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  element.animate(SHAKE_FRAMES, { duration: 360, easing: 'ease-in-out' })
}

/** Classes for a box with an error: red outline, also while focused (see index.css). */
export const INVALID_FIELD_CLASS = 'field-invalid'

/**
 * A box the browser itself refuses on submit (empty or not an email address)
 * gets the same red outline and shake until it is typed in. The browser still
 * shows its own message.
 */
export function markBrowserInvalidFields() {
  const boxOf = (input) => {
    const framed = parseFloat(getComputedStyle(input).borderTopWidth) > 0
    const frame = input.closest('.registration-field, .input-focus-frame')
    return frame || (framed ? input : input.closest("label[class*='border'], div[class*='border']")) || input
  }
  document.addEventListener('invalid', (event) => {
    const box = boxOf(event.target)
    box.setAttribute('data-field-invalid', '')
    shakeElement(box)
  }, true)
  document.addEventListener('input', (event) => {
    event.target.closest?.('[data-field-invalid]')?.removeAttribute('data-field-invalid')
  }, true)
}

/** Classes for a box whose request went through: green outline, also while focused (see index.css). */
export const VALID_FIELD_CLASS = 'field-valid'
