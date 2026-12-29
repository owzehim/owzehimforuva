import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle, Gift, Info, MapPin, Trash, WarningCircle, XCircle } from '@phosphor-icons/react'
import { FeedbackContext } from './feedbackContext.js'
import { t } from '../../lib/language'

// In-app replacements for window.alert / window.confirm. They are ordinary
// app elements, so they look the same in Safari, Chrome and the installed PWA
// (no "app.uva-in.nl says…" header, never blocked by in-app browsers), follow
// dark mode and keep clear of the notch and home indicator.

const TOAST_TIMEOUT_MS = 3200
// Problems and messages with a button stay until dismissed.
const staysOpen = (type, action) => Boolean(action) || type === 'error' || type === 'warning'
const LAYER = 2000

const TOAST_ICONS = {
  success: <CheckCircle size={22} weight="fill" className="flex-shrink-0 text-green-600" aria-hidden="true" />,
  info: <Info size={22} weight="fill" className="flex-shrink-0 text-gray-500" aria-hidden="true" />,
  error: <XCircle size={22} weight="fill" className="flex-shrink-0 text-red-500" aria-hidden="true" />,
  warning: <WarningCircle size={22} weight="fill" className="flex-shrink-0 text-amber-500" aria-hidden="true" />,
}

const DIALOG_ICONS = {
  trash: <Trash size={26} weight="bold" className="text-red-500" aria-hidden="true" />,
  warning: <WarningCircle size={28} weight="fill" className="text-amber-500" aria-hidden="true" />,
  location: <MapPin size={28} weight="fill" className="text-orange-500" aria-hidden="true" />,
  gift: <Gift size={36} weight="fill" className="text-orange-500" aria-hidden="true" />,
}

let nextId = 1

// A swipe this far (px) toward the screen edge, or a quick flick, dismisses
// the toast; a shorter drag springs back. Top toasts swipe up, bottom ones down.
const SWIPE_DISMISS_PX = 36
const SWIPE_FLICK_PX_PER_MS = 0.5
const SWIPE_FLICK_MIN_PX = 20
const SWIPE_TAP_SLOP_PX = 6

function Toast({ toast, onDismiss, edge = 'top' }) {
  const { type = 'info', title, message, action } = toast
  const direction = edge === 'top' ? -1 : 1
  const [offset, setOffset] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const [dragging, setDragging] = useState(false)
  const drag = useRef(null)
  // The click that follows a drag is not a tap.
  const swallowClick = useRef(false)

  const dismiss = useCallback(() => onDismiss(toast.id), [onDismiss, toast.id])

  const onPointerDown = (event) => {
    if (leaving || event.button > 0) return
    swallowClick.current = false
    drag.current = { startY: event.clientY, startTime: event.timeStamp, moved: false, pointerId: event.pointerId }
  }

  const onPointerMove = (event) => {
    const current = drag.current
    if (!current || current.pointerId !== event.pointerId) return
    const delta = event.clientY - current.startY
    if (!current.moved && Math.abs(delta) > SWIPE_TAP_SLOP_PX) {
      current.moved = true
      setDragging(true)
      event.currentTarget.setPointerCapture?.(event.pointerId)
    }
    if (!current.moved) return
    // Toward the edge it follows the finger; the other way it resists.
    setOffset(delta * direction > 0 ? delta : delta / 4)
  }

  const onPointerEnd = (event) => {
    const current = drag.current
    drag.current = null
    if (!current || current.pointerId !== event.pointerId) return
    if (!current.moved) return
    swallowClick.current = true
    setDragging(false)
    const delta = event.clientY - current.startY
    const speed = (delta * direction) / Math.max(1, event.timeStamp - current.startTime)
    if (delta * direction > SWIPE_DISMISS_PX || (delta * direction > SWIPE_FLICK_MIN_PX && speed > SWIPE_FLICK_PX_PER_MS)) {
      setLeaving(true)
      setOffset(direction * (window.innerHeight / 2))
      window.setTimeout(dismiss, 180)
    } else {
      setOffset(0)
    }
  }

  return (
    <div
      role={type === 'error' || type === 'warning' ? 'alert' : 'status'}
      className="uvain-toast pointer-events-auto relative flex w-full touch-none select-none items-center gap-2.5 rounded-2xl bg-white px-3.5 py-3 text-left shadow-[0_8px_24px_rgba(0,0,0,0.14)] dark:bg-[#1f1f22] dark:shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
      style={{
        transform: offset ? `translateY(${offset}px)` : undefined,
        opacity: leaving ? 0 : 1,
        transition: dragging ? 'none' : 'transform 180ms ease-out, opacity 180ms ease-out',
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onClick={() => {
        if (swallowClick.current) {
          swallowClick.current = false
          return
        }
        if (!action && !leaving) dismiss()
      }}
    >
      {TOAST_ICONS[type] || TOAST_ICONS.info}
      <div className="min-w-0 flex-1">
        <p className="break-keep text-sm font-semibold text-gray-900 dark:text-white">{t(title)}</p>
        {message && <p className="mt-0.5 break-keep text-xs leading-snug text-gray-500 dark:text-gray-400">{t(message)}</p>}
      </div>
      {action && (
        <button
          type="button"
          className="flex-shrink-0 whitespace-nowrap px-1 py-2 text-sm font-bold text-orange-500"
          onClick={(event) => {
            event.stopPropagation()
            dismiss()
            action.onClick?.()
          }}
        >
          {t(action.label)}
        </button>
      )}
      {staysOpen(type, action) && (
        <button
          type="button"
          className="uvain-toast-close sr-only"
          aria-label={t('알림 닫기')}
          onClick={(event) => {
            event.stopPropagation()
            dismiss()
          }}
        />
      )}
    </div>
  )
}

function useDialogKeys(open, onCancel, containerRef) {
  useEffect(() => {
    if (!open) return undefined
    const previous = document.activeElement
    const focusFirst = window.requestAnimationFrame(() => {
      // Focus the dialog itself (announced by screen readers, Esc/Tab work)
      // without drawing a focus ring on a button for touch users.
      containerRef.current?.focus({ preventScroll: true })
    })
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCancel()
      }
      // Keep keyboard focus inside the dialog.
      if (event.key === 'Tab' && containerRef.current) {
        const buttons = [...containerRef.current.querySelectorAll('button')]
        if (buttons.length === 0) return
        const first = buttons[0]
        const last = buttons[buttons.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      window.cancelAnimationFrame(focusFirst)
      document.removeEventListener('keydown', onKey)
      if (previous && typeof previous.focus === 'function') previous.focus()
    }
  }, [open, onCancel, containerRef])
}

function Dialog({ dialog, onResolve }) {
  const containerRef = useRef(null)
  const [shown, setShown] = useState(false)
  const cancel = useCallback(() => onResolve(false), [onResolve])
  useDialogKeys(true, cancel, containerRef)
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setShown(true))
    return () => window.cancelAnimationFrame(frame)
  }, [])

  const {
    kind = 'confirm',
    variant = 'sheet',
    tone = 'primary',
    icon,
    title,
    message,
    confirmLabel = '확인',
    cancelLabel = '취소',
  } = dialog
  const titleId = `uvain-dialog-title-${dialog.id}`
  const messageId = `uvain-dialog-message-${dialog.id}`
  const primaryClass = tone === 'danger'
    ? 'bg-red-500 text-white active:bg-red-600'
    : 'bg-orange-500 text-white active:bg-orange-600'
  const secondaryClass = 'bg-gray-100 text-gray-900 active:bg-gray-200 dark:bg-[#2c2c2e] dark:text-white'
  const isNotice = kind === 'notice'

  const iconNode = icon && DIALOG_ICONS[icon]
  const iconWrapClass = icon === 'trash'
    ? 'mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 dark:bg-red-500/15'
    : icon === 'location'
      ? 'mb-3.5 flex h-13 w-13 items-center justify-center rounded-2xl bg-orange-50 dark:bg-orange-500/15'
      : 'mx-auto mb-2 flex items-center justify-center'

  const body = (
    <>
      {iconNode && <div className={iconWrapClass} style={icon === 'location' ? { width: 52, height: 52 } : undefined}>{iconNode}</div>}
      <h2 id={titleId} className="break-keep text-lg font-bold leading-snug text-gray-900 dark:text-white">{t(title)}</h2>
      {message && (
        <p id={messageId} className="mt-2 whitespace-pre-line break-keep text-sm leading-relaxed text-gray-500 dark:text-gray-400">
          {t(message)}
        </p>
      )}
    </>
  )

  const buttons = isNotice ? (
    <button type="button" className={`mt-5 h-[50px] w-full rounded-full text-[15px] font-semibold ${primaryClass}`} onClick={() => onResolve(true)}>
      {t(confirmLabel)}
    </button>
  ) : variant === 'dialog' ? (
    <div className="mt-5 flex gap-2.5">
      <button type="button" className={`h-[50px] flex-1 rounded-full text-[15px] font-semibold ${secondaryClass}`} onClick={cancel}>{t(cancelLabel)}</button>
      <button type="button" className={`h-[50px] flex-1 rounded-full text-[15px] font-semibold ${primaryClass}`} onClick={() => onResolve(true)}>{t(confirmLabel)}</button>
    </div>
  ) : (
    <div className="mt-5 flex flex-col gap-2.5">
      <button type="button" className={`h-[50px] w-full rounded-full text-[15px] font-semibold ${primaryClass}`} onClick={() => onResolve(true)}>{t(confirmLabel)}</button>
      <button type="button" className={`h-[50px] w-full rounded-full text-[15px] font-semibold ${secondaryClass}`} onClick={cancel}>{t(cancelLabel)}</button>
    </div>
  )

  const centered = variant === 'dialog'
  return (
    <div className="uvain-dialog-layer fixed inset-0" style={{ zIndex: LAYER + 100 }}>
      <div
        className="absolute inset-0 bg-gray-900/45 transition-opacity duration-200"
        style={{ opacity: shown ? 1 : 0 }}
        onClick={isNotice ? () => onResolve(true) : cancel}
        aria-hidden="true"
      />
      <div
        ref={containerRef}
        tabIndex={-1}
        role={isNotice ? 'dialog' : 'alertdialog'}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={message ? messageId : undefined}
        className={centered
          ? 'uvain-dialog slide-motion outline-none absolute left-1/2 top-1/2 w-[calc(100%-56px)] max-w-[340px] rounded-[22px] bg-white px-[22px] pb-5 pt-[26px] text-center shadow-xl transition-all duration-200 dark:bg-[#1f1f22]'
          : `uvain-sheet slide-motion outline-none absolute bottom-0 left-1/2 w-full max-w-[480px] rounded-t-3xl bg-white px-5 pt-[26px] shadow-xl transition-transform duration-300 dark:bg-[#1f1f22] ${icon === 'location' ? 'text-left' : 'text-center'}`}
        style={centered
          ? { transform: `translate(-50%, -50%) scale(${shown ? 1 : 0.96})`, opacity: shown ? 1 : 0 }
          : {
              transform: `translate(-50%, ${shown ? '0' : '100%'})`,
              paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 24px)',
              transitionTimingFunction: 'cubic-bezier(0.4,0,0.2,1)',
            }}
      >
        {body}
        {buttons}
      </div>
    </div>
  )
}

export default function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const [dialogs, setDialogs] = useState([])
  const timers = useRef(new Map())

  const dismissToast = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
    const timer = timers.current.get(id)
    if (timer) window.clearTimeout(timer)
    timers.current.delete(id)
  }, [])

  const showToast = useCallback((type, title, options = {}) => {
    const id = nextId++
    const toast = { id, type, title, message: options.message, action: options.action }
    setToasts((current) => [...current.filter((item) => item.title !== title).slice(-2), toast])
    if (!staysOpen(type, options.action)) {
      timers.current.set(id, window.setTimeout(() => dismissToast(id), options.duration ?? TOAST_TIMEOUT_MS))
    }
    return id
  }, [dismissToast])

  const openDialog = useCallback((dialog) => new Promise((resolve) => {
    const id = nextId++
    setDialogs((current) => [...current, { ...dialog, id, resolve }])
  }), [])

  const resolveDialog = useCallback((id, value) => {
    setDialogs((current) => {
      const dialog = current.find((item) => item.id === id)
      dialog?.resolve(value)
      return current.filter((item) => item.id !== id)
    })
  }, [])

  useEffect(() => () => {
    for (const timer of timers.current.values()) window.clearTimeout(timer)
  }, [])

  const api = useMemo(() => ({
    toast: {
      success: (title, options) => showToast('success', title, options),
      info: (title, options) => showToast('info', title, options),
      error: (title, options) => showToast('error', title, options),
      warning: (title, options) => showToast('warning', title, options),
      dismiss: dismissToast,
      /** Removes messages whose button (다시 시도) no longer applies. */
      clearActions: () => setToasts((current) => (
        current.some((toast) => toast.action) ? current.filter((toast) => !toast.action) : current
      )),
    },
    /** Resolves true when confirmed, false when cancelled. */
    confirm: (options) => openDialog({ ...options, kind: 'confirm' }),
    /** One-button explainer (for example a missing permission). */
    notice: (options) => openDialog({ ...options, kind: 'notice', variant: 'sheet' }).then(() => undefined),
  }), [showToast, dismissToast, openDialog])

  const plainToasts = toasts.filter((toast) => !toast.action)
  const actionToasts = toasts.filter((toast) => toast.action)
  const activeDialog = dialogs[0]

  return (
    <FeedbackContext.Provider value={api}>
      {children}
      {typeof document !== 'undefined' && createPortal(
        <>
          <div
            className="uvain-toasts-top pointer-events-none fixed left-0 right-0 mx-auto flex w-full max-w-[480px] flex-col gap-2 px-4"
            style={{ top: 'calc(env(safe-area-inset-top, 0px) + 12px)', zIndex: LAYER }}
            aria-live="polite"
          >
            {plainToasts.map((toast) => <Toast key={toast.id} toast={toast} onDismiss={dismissToast} edge="top" />)}
          </div>
          <div
            className="uvain-toasts-bottom pointer-events-none fixed left-0 right-0 mx-auto flex w-full max-w-[480px] flex-col gap-2 px-3"
            style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 80px)', zIndex: LAYER }}
            aria-live="polite"
          >
            {actionToasts.map((toast) => <Toast key={toast.id} toast={toast} onDismiss={dismissToast} edge="bottom" />)}
          </div>
          {activeDialog && (
            <Dialog
              key={activeDialog.id}
              dialog={activeDialog}
              onResolve={(value) => resolveDialog(activeDialog.id, value)}
            />
          )}
        </>,
        document.body,
      )}
    </FeedbackContext.Provider>
  )
}
