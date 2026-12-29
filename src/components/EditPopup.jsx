import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from '@phosphor-icons/react'
import { t } from '../lib/language'

let openPopups = 0

/**
 * Admin add and edit forms open in this popup instead of expanding the page.
 * A centred block on every screen size; the content scrolls inside it and the
 * page behind stays still. Closes with the X button, the
 * form's own 취소, or Esc (not by tapping outside, so edits are not lost).
 */
export default function EditPopup({ label, onClose, children }) {
  const [shown, setShown] = useState(false)
  const panelRef = useRef(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose }, [onClose])

  // Runs once per opening: focus, scroll lock and Esc. (onClose is read from
  // a ref so typing in the form never re-runs this and steals focus.)
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setShown(true))
    openPopups += 1
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const previousFocus = document.activeElement
    panelRef.current?.focus({ preventScroll: true })
    const onKey = (event) => {
      if (event.key === 'Escape' && !document.querySelector('.uvain-dialog-layer')) onCloseRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('keydown', onKey)
      openPopups -= 1
      if (openPopups === 0) document.body.style.overflow = previousOverflow
      if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus({ preventScroll: true })
    }
  }, [])

  return createPortal(
    <div
      className="admin-edit-popup fixed inset-0 flex items-center justify-center"
      style={{
        zIndex: 1500,
        paddingTop: 'max(16px, env(safe-area-inset-top, 0px))',
        paddingRight: 'max(16px, env(safe-area-inset-right, 0px))',
        paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))',
        paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))',
      }}
    >
      <div
        className="absolute inset-0 bg-gray-900/45 transition-opacity duration-200"
        style={{ opacity: shown ? 1 : 0 }}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className="slide-motion relative flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-gray-50 shadow-2xl outline-none transition-[opacity,transform] duration-200"
        style={{
          opacity: shown ? 1 : 0,
          // Only animate while opening: a transform at rest would make
          // position:fixed children (the photo cropper) position relative to
          // this panel instead of the screen.
          transform: shown ? undefined : 'scale(0.96)',
          transitionTimingFunction: 'cubic-bezier(0.4,0,0.2,1)',
        }}
      >
        <div className="flex flex-shrink-0 justify-end px-3 py-1.5">
          <button
            type="button"
            onClick={onClose}
            aria-label={t('닫기')}
            className="flex h-9 w-9 items-center justify-center rounded-full text-gray-500 hover:bg-gray-200"
          >
            <X size={20} weight="bold" />
          </button>
        </div>
        <div
          className="admin-edit-scroll scrollbar-hidden min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4"
        >
          {children}
        </div>
      </div>
    </div>,
    document.body,
  )
}
