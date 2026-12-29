import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Question } from '@phosphor-icons/react'
import { t } from '../lib/language'

const BUBBLE_WIDTH = 232
const EDGE = 8

// LEG-15: a small "?" next to a heading. Tapping it opens a speech bubble that
// explains where the information comes from; tapping again, tapping outside,
// pressing Escape or scrolling closes it. The bubble is rendered at the page
// level so card containers with overflow cannot clip it, and it stays within
// the left and right edges of the nearest [data-info-tip-bounds] element (the
// review box), or of the screen when there is none. placement="top" opens the
// bubble above the "?" (e.g. inside a form field near the keyboard).
export default function InfoTip({ label, children, placement = 'bottom', ariaLabel }) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState(null)
  const buttonRef = useRef(null)
  const bubbleRef = useRef(null)
  const bubbleId = useId()

  const close = useCallback(() => setOpen(false), [])

  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return
    const rect = buttonRef.current.getBoundingClientRect()
    const box = buttonRef.current.closest('[data-info-tip-bounds]')?.getBoundingClientRect()
    const minLeft = Math.max(box ? box.left : 0, 0) + EDGE
    const maxRight = Math.min(box ? box.right : window.innerWidth, window.innerWidth) - EDGE
    const width = Math.min(BUBBLE_WIDTH, maxRight - minLeft)
    const anchorX = rect.left + rect.width / 2
    const left = Math.min(Math.max(anchorX - width / 2, minLeft), maxRight - width)
    // The tail points at the "?" but never leaves the bubble's rounded edge.
    const arrowLeft = Math.min(Math.max(anchorX - left, 12), width - 12)
    setPosition({ top: placement === 'top' ? rect.top - 6 : rect.bottom + 6, left, width, arrowLeft })
  }, [open, placement])

  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (event) => {
      if (buttonRef.current?.contains(event.target) || bubbleRef.current?.contains(event.target)) return
      close()
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        close()
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open, close])

  // Keep the card's own tap and drag handling from reacting to the "?".
  const stop = (event) => event.stopPropagation()

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={ariaLabel || t('{label} 안내', { label })}
        aria-expanded={open}
        aria-describedby={open ? bubbleId : undefined}
        onClick={(event) => {
          event.stopPropagation()
          setOpen((current) => !current)
        }}
        onPointerDown={stop}
        onTouchStart={stop}
        onMouseDown={stop}
        className="info-tip-button -my-1 -ml-[1.75px] -mr-1.5 inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-gray-500 hover:text-gray-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400 dark:text-gray-400 dark:hover:text-gray-200"
      >
        <Question size={13} weight="bold" aria-hidden="true" />
      </button>
      {open && position && createPortal(
        <div
          ref={bubbleRef}
          id={bubbleId}
          role="tooltip"
          onPointerDown={stop}
          onTouchStart={stop}
          onClick={stop}
          className="info-tip-bubble fixed z-[1000] rounded-lg bg-gray-900 px-3 py-2 text-left text-[11px] font-normal leading-snug text-white shadow-lg dark:bg-gray-100 dark:text-gray-900"
          style={{
            top: position.top,
            left: position.left,
            width: position.width,
            transform: placement === 'top' ? 'translateY(-100%)' : undefined,
          }}
        >
          <span
            aria-hidden="true"
            className={`absolute ${placement === 'top' ? '-bottom-1' : '-top-1'} h-2 w-2 rotate-45 bg-gray-900 dark:bg-gray-100`}
            style={{ left: position.arrowLeft - 4 }}
          />
          <span className="relative">{children}</span>
        </div>,
        document.body,
      )}
    </>
  )
}
