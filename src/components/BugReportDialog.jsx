import { useRef, useState } from 'react'
import { X } from '@phosphor-icons/react'
import { submitBugReport } from '../api/bugReportApi'
import { BUG_REPORT_AREAS, BUG_REPORT_MAX_LENGTH, isBugReportLongEnough } from '../domain/bugReport'
import { useModalFocus } from '../hooks/useModalFocus'
import { useFeedback } from './feedback/feedbackContext.js'
import { FieldError, InlineAlert, invalidFieldClass } from './feedback/FieldError.jsx'

/**
 * '버그 신고' form in Settings. Stays mounted while closed, so text typed
 * before closing is still there when the member opens it again.
 */
export default function BugReportDialog({ open, onClose }) {
  const { toast } = useFeedback()
  const dialogRef = useRef(null)
  const [area, setArea] = useState('')
  const [description, setDescription] = useState('')
  const [tooShort, setTooShort] = useState(false)
  const [failed, setFailed] = useState(false)
  const [sending, setSending] = useState(false)

  const close = () => {
    if (sending) return
    setTooShort(false)
    setFailed(false)
    onClose()
  }
  const handleKeyDown = useModalFocus(dialogRef, close, { enabled: open, closeOnEscape: !sending })

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (sending || !area) return
    setFailed(false)
    if (!isBugReportLongEnough(description)) {
      setTooShort(true)
      return
    }

    setSending(true)
    const saved = await submitBugReport({ area, description }).catch(() => false)
    setSending(false)
    if (!saved) {
      setFailed(true)
      return
    }
    setArea('')
    setDescription('')
    onClose()
    toast.success('버그 신고 접수 완료')
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bug-report-title"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className="max-h-[85dvh] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-5 shadow-xl outline-none dark:bg-[#161616]"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="bug-report-title" className="text-base font-bold text-gray-900 dark:text-white">버그 신고</h2>
          <button type="button" onClick={close} disabled={sending} aria-label="닫기" className="-m-2 p-2 text-gray-500 disabled:opacity-50 dark:text-gray-400">
            <X size={18} weight="bold" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <fieldset className="mt-4" disabled={sending}>
            <legend className="text-xs font-medium text-gray-700 dark:text-gray-300">문제가 생긴 화면</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {BUG_REPORT_AREAS.map((option) => (
                <label
                  key={option.key}
                  className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm font-medium focus-within:ring-2 focus-within:ring-orange-400 ${
                    area === option.key
                      ? 'border-gray-900 bg-gray-900 text-white dark:border-gray-100 dark:bg-gray-100 dark:text-gray-950'
                      : 'border-gray-200 text-gray-700 dark:border-gray-700 dark:text-gray-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="bug-report-area"
                    value={option.key}
                    checked={area === option.key}
                    onChange={() => setArea(option.key)}
                    className="sr-only"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>

          <label htmlFor="bug-report-description" className="mt-4 block text-xs font-medium text-gray-700 dark:text-gray-300">
            문제 내용
          </label>
          <textarea
            id="bug-report-description"
            rows={5}
            maxLength={BUG_REPORT_MAX_LENGTH}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value)
              setTooShort(false)
            }}
            disabled={sending}
            aria-invalid={tooShort}
            aria-describedby={tooShort ? 'bug-report-description-error bug-report-note' : 'bug-report-note'}
            className={`mt-2 w-full resize-none rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-base text-gray-900 outline-none focus:border-orange-500 dark:border-gray-700 dark:text-white ${tooShort ? invalidFieldClass : ''}`}
          />
          <FieldError id="bug-report-description-error">{tooShort ? '문제 내용 10자 이상 입력' : ''}</FieldError>
          <p id="bug-report-note" className="mt-1.5 break-keep text-xs text-gray-500 dark:text-gray-400">
            앱 버전과 기기·브라우저 종류 함께 전송
          </p>

          {failed && <div className="mt-3"><InlineAlert title="전송 실패. 잠시 후 다시 시도" /></div>}

          <button
            type="submit"
            disabled={sending || !area}
            className="mt-4 w-full rounded-full bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {sending ? '전송 중…' : '보내기'}
          </button>
        </form>
      </section>
    </div>
  )
}
