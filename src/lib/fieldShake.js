// Short side-to-side shake for a form box with an error (wrong or mismatched
// password). Uses the Web Animations API so it restarts on every call.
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

/** Classes for a box whose request went through: green outline, also while focused (see index.css). */
export const VALID_FIELD_CLASS = 'field-valid'
