import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ArrowsClockwise, CircleNotch } from '@phosphor-icons/react'
import { applyWaitingUpdate, isScreenBusy, isUpdatePromptAllowedOn, isUpdateReady, onUpdateReady } from '../lib/appUpdate.js'
import { useModalFocus } from '../hooks/useModalFocus.js'
import { t } from '../lib/language'

const CHECK_MS = 1000
const RELOAD_WAIT_MS = 10_000

// OPS-17: "새로운 업데이트가 있습니다" sheet. Opens once a new version is
// waiting and the member is on a main screen with nothing else going on.
// 나중에 (or a tap outside) hides it until the app is opened again, which
// installs the update anyway; 업데이트 switches versions now.
export default function UpdatePrompt() {
  const location = useLocation()
  const [ready, setReady] = useState(() => isUpdateReady())
  const [dismissed, setDismissed] = useState(false)
  const [open, setOpen] = useState(false)
  const allowed = isUpdatePromptAllowedOn(location.pathname)
  const waiting = ready && !dismissed && !open && allowed

  useEffect(() => onUpdateReady(setReady), [])

  // Two quiet checks in a row, so it never opens between two popups.
  useEffect(() => {
    if (!waiting) return undefined
    let quietChecks = 0
    const timer = window.setInterval(() => {
      quietChecks = isScreenBusy() ? 0 : quietChecks + 1
      if (quietChecks >= 2) setOpen(true)
    }, CHECK_MS)
    return () => window.clearInterval(timer)
  }, [waiting])

  if (!open || !allowed) return null
  return <UpdateSheet onClose={() => { setOpen(false); setDismissed(true) }} />
}

function UpdateSheet({ onClose }) {
  const sheetRef = useRef(null)
  const [shown, setShown] = useState(false)
  const [updating, setUpdating] = useState(false)
  const later = () => { if (!updating) onClose() }
  const handleKeyDown = useModalFocus(sheetRef, later, { closeOnEscape: !updating })

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setShown(true))
    return () => window.cancelAnimationFrame(frame)
  }, [])

  // The page normally reloads right away. If it does not, never leave the
  // member stuck behind the sheet.
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose })
  useEffect(() => {
    if (!updating) return undefined
    const timer = window.setTimeout(() => closeRef.current(), RELOAD_WAIT_MS)
    return () => window.clearTimeout(timer)
  }, [updating])

  const update = () => {
    if (updating) return
    setUpdating(true)
    if (!applyWaitingUpdate()) onClose()
  }

  // Same look as the confirmation sheets (FeedbackProvider).
  const buttonClass = 'h-[50px] w-full rounded-full text-[15px] font-semibold disabled:opacity-50'
  return (
    <div className="uvain-dialog-layer fixed inset-0" style={{ zIndex: 2100 }}>
      <div
        className="absolute inset-0 bg-gray-900/45 transition-opacity duration-200"
        style={{ opacity: shown ? 1 : 0 }}
        onClick={later}
        aria-hidden="true"
      />
      <div
        ref={sheetRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-sheet-title"
        onKeyDown={handleKeyDown}
        className="uvain-sheet slide-motion absolute bottom-0 left-1/2 w-full max-w-[480px] rounded-t-3xl bg-white px-5 pt-[26px] text-center shadow-xl outline-none transition-transform duration-300 dark:bg-[#1f1f22]"
        style={{
          transform: `translate(-50%, ${shown ? '0' : '100%'})`,
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 24px)',
          transitionTimingFunction: 'cubic-bezier(0.4,0,0.2,1)',
        }}
      >
        <div className="mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-full bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
          {updating
            ? <CircleNotch size={28} className="animate-spin" aria-hidden="true" />
            : <ArrowsClockwise size={28} aria-hidden="true" />}
        </div>
        <h2 id="update-sheet-title" aria-live="polite" className="break-keep text-lg font-bold leading-snug text-gray-900 dark:text-white">
          {updating ? t('업데이트 중…') : t('새로운 업데이트가 있습니다')}
        </h2>
        <div className="mt-5 flex flex-col gap-2.5">
          <button type="button" disabled={updating} onClick={update} className={`${buttonClass} bg-orange-500 text-white active:bg-orange-600`}>
            {t('업데이트')}
          </button>
          <button type="button" disabled={updating} onClick={later} className={`${buttonClass} bg-gray-100 text-gray-900 active:bg-gray-200 dark:bg-[#2c2c2e] dark:text-white`}>
            {t('나중에')}
          </button>
        </div>
      </div>
    </div>
  )
}
