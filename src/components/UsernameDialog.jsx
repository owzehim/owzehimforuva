import { useEffect, useRef, useState } from 'react'
import { useModalFocus } from '../hooks/useModalFocus'
import { useFieldShake } from '../hooks/useFieldError'
import { INVALID_FIELD_CLASS } from '../lib/fieldShake'
import { FieldError } from './feedback/FieldError.jsx'
import { t } from '../lib/language'

/**
 * Username popup in Settings. Sits in the upper part of the screen so the
 * phone keyboard does not cover it. A tap outside does not close it, so typed
 * text is not lost.
 */
export default function UsernameDialog({ value, onChange, error, saving, onSave, onClose }) {
  const dialogRef = useRef(null)
  const [attempt, setAttempt] = useState(0)
  const inputRef = useFieldShake(error, attempt)
  const close = () => { if (!saving) onClose() }
  const handleKeyDown = useModalFocus(dialogRef, close, { closeOnEscape: !saving })

  // Runs after useModalFocus, which has remembered where to return the focus
  // to. Again after a failed save: disabled fields lose the focus.
  useEffect(() => {
    if (!saving) inputRef.current?.focus()
  }, [saving, inputRef])

  const buttonClass = 'h-11 flex-1 rounded-full text-sm font-semibold disabled:opacity-50'
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto overscroll-contain bg-black/60 px-4 pt-[18dvh]">
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="username-dialog-title"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl outline-none dark:bg-[#161616]"
      >
        <h2 id="username-dialog-title" className="text-base font-bold text-gray-900 dark:text-white">{t('닉네임 변경')}</h2>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            setAttempt((count) => count + 1)
            onSave()
          }}
        >
          <div className="relative">
          <input
            ref={inputRef}
            type="text"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            disabled={saving}
            placeholder="Username"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-labelledby="username-dialog-title"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'username-dialog-error' : undefined}
            className={`mt-4 h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-base text-gray-900 outline-none dark:border-gray-700 dark:text-white ${error ? INVALID_FIELD_CLASS : ''}`}
          />
          <FieldError id="username-dialog-error">{error}</FieldError>
          </div>
          {/* Room for the longest error: two lines, then a clear gap. */}
          <div className="mt-14 flex gap-2.5">
            <button type="button" onClick={close} disabled={saving} className={`${buttonClass} bg-gray-100 text-gray-900 active:bg-gray-200 dark:bg-[#2c2c2e] dark:text-white`}>
              {t('취소')}
            </button>
            <button type="submit" disabled={saving} className={`${buttonClass} bg-orange-500 text-white active:bg-orange-600`}>
              {t('저장')}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
