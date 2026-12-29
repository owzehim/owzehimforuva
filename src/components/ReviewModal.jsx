// ─────────────────────────────────────────────────────────────
// ReviewModal
// The popup shown to members 30 minutes after a store visit in production.
// Receives all state and actions from useReviewPrompt hook —
// this component is purely presentational.
// ─────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from 'react'
import { Star, StarHalf, X } from '@phosphor-icons/react'
import { getPlaceReviewCriteria } from '../domain/reviewCriteria'
import PlaceIcon from './icons/PlaceIcon'
import { useModalFocus } from '../hooks/useModalFocus'
import { FieldError } from './feedback/FieldError.jsx'
import { useErrorToast } from '../hooks/useErrorToast'
import { t } from '../lib/language'

const DEFAULT_CRITERIA = getPlaceReviewCriteria(null)

// ── Star row ─────────────────────────────────────────────────
// rating can be a whole number (1–5) or a half (0.5–4.5).
// Tap a star once  → whole rating (e.g. 4)
// Tap same star again → half rating one step below (e.g. 3.5)
function StarRow({ rating, onSelect, error }) {
  function starWeight(value) {
    if (rating === null) return 'regular'
    if (value < rating) return 'fill'
    if (value === Math.ceil(rating) && rating % 1 !== 0) return 'half'
    if (value <= rating) return 'fill'
    return 'regular'
  }

  function handleStarClick(value) {
    if (rating === value) {
      onSelect(value - 0.5)
    } else {
      onSelect(value)
    }
  }

  return (
    <div className="relative flex flex-col items-center gap-2 text-center">
      <p className="text-sm font-medium text-gray-700">{t('이 장소는 몇 점인가요?')}</p>
      <div className="flex gap-2">
        {[1, 2, 3, 4, 5].map((value) => {
          const weight = starWeight(value)
          return (
            <button
              key={value}
              onClick={() => handleStarClick(value)}
              className="p-1 transition-transform active:scale-[0.96]"
              aria-label={rating === value - 0.5 ? t('{value}점, 현재 {rating}점', { value, rating }) : t('{value}점', { value })}
              aria-pressed={weight !== 'regular'}
            >
              {weight === 'half' ? (
                <StarHalf size={36} weight="fill" color="#f97316" />
              ) : (
                <Star
                  size={36}
                  weight={weight}
                  color={weight !== 'regular' ? '#f97316' : '#d1d5db'}
                />
              )}
            </button>
          )
        })}
      </div>
      <FieldError>{error}</FieldError>
    </div>
  )
}

// ── Tag chip ─────────────────────────────────────────────────
function TagChip({ tag, selected, onToggle }) {
  return (
    <button
      onClick={() => onToggle(tag.key)}
      aria-pressed={selected}
      className={`
        flex items-center justify-center gap-1.5 py-2.5 rounded-2xl border text-sm font-medium
        transition active:scale-[0.96]
        ${
          selected
            ? 'bg-orange-500 border-orange-500 text-white'
            : 'bg-white border-gray-200 text-gray-600 hover:border-orange-300'
        }
      `}
    >
      <PlaceIcon
        name={tag.icon}
        size={16}
        weight={selected ? 'fill' : 'regular'}
        color={selected ? '#ffffff' : '#6b7280'}
      />
      {t(tag.label)}
    </button>
  )
}

// ── Main component ────────────────────────────────────────────
export default function ReviewModal({
  open,
  storeName,
  criteria = DEFAULT_CRITERIA,
  rating,
  tags,
  comment,
  errors,
  submitError,
  submitting,
  onSelectRating,
  onToggleTag,
  onCommentChange,
  onSubmit,
  onSkip,
}) {
  const [visible, setVisible] = useState(false)
  const [closing, setClosing] = useState(false)
  const showErrorToast = useErrorToast()

  useEffect(() => {
    showErrorToast(submitError ? '평가 전송 실패' : '', { message: submitError })
  }, [submitError, showErrorToast])

  const touchStartY = useRef(null)
  const touchStartX = useRef(null)
  const sheetRef = useRef(null)

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => setVisible(true))
    }
  }, [open])

  const handleClose = () => {
    setVisible(false)
    setClosing(true)
    setTimeout(() => {
      setClosing(false)
      onSkip()
    }, 320)
  }

  const handleDialogKeyDown = useModalFocus(sheetRef, handleClose, {
    enabled: open || closing,
  })

  const handleTouchStart = (e) => {
    touchStartY.current = e.touches[0].clientY
    touchStartX.current = e.touches[0].clientX
  }

  const handleTouchEnd = (e) => {
    if (touchStartY.current == null) return
    const dy = e.changedTouches[0].clientY - touchStartY.current
    const dx = Math.abs(e.changedTouches[0].clientX - touchStartX.current)
    touchStartY.current = null
    touchStartX.current = null
    if (dy > 60 && dy > dx) {
      handleClose()
    }
  }

  if (!open && !closing) return null

  return (
    <>
      {/* Backdrop — fades in/out */}
      <div
        className="fixed inset-0 z-[1100]"
        style={{
          background: 'rgba(0,0,0,0.5)',
          opacity: visible ? 1 : 0,
          transition: 'opacity 0.38s ease',
        }}
        onClick={handleClose}
      />

      {/* Sheet — slides up from bottom */}
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-modal-title"
        tabIndex={-1}
        onKeyDown={handleDialogKeyDown}
        className="slide-motion fixed bottom-0 left-0 right-0 z-[1200] bg-white rounded-t-3xl"
        style={{
          paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)',
          maxHeight: '92dvh',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          transform: visible ? 'translate3d(0, 0, 0)' : 'translate3d(0, 104%, 0)',
          transition: visible
            ? 'transform 0.48s cubic-bezier(0.22, 1, 0.36, 1)'
            : 'transform 0.28s cubic-bezier(0.4, 0, 1, 1)',
          willChange: 'transform',
          backfaceVisibility: 'hidden',
          WebkitBackfaceVisibility: 'hidden',
          WebkitOverflowScrolling: 'touch',
        }}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 bg-gray-300 rounded-full" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-2 pb-4">
          <div>
            <p className="text-xs text-orange-500 font-medium mb-0.5">{t('가본 사람 한마디')}</p>
            <h2 id="review-modal-title" className="text-base font-bold text-gray-900">{storeName}</h2>
            <p className="text-xs text-gray-400 mt-0.5">
              {t('추천 메뉴나 매장 분위기, 다음 사람을 위한 꿀팁을 남겨주세요!')}
            </p>
          </div>
          <button
            onClick={handleClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 flex-shrink-0"
            aria-label={t('닫기')}
          >
            <X size={16} weight="bold" />
          </button>
        </div>

        <div className="px-5 flex flex-col gap-6 pb-4">
          {/* Star rating */}
          <StarRow rating={rating} onSelect={onSelectRating} error={errors.rating} />

          {/* Tag chips — 2×2 centered grid */}
          <div className="relative flex flex-col gap-2">
            <p className="text-sm font-medium text-gray-700">
              {t('어떤 점이 좋았나요?')}{' '}
              <span className="text-gray-400 font-normal ml-1">{t('(복수 선택 가능)')}</span>
            </p>
            <div className="grid grid-cols-2 gap-2">
              {criteria.map((tag) => (
                <TagChip
                  key={tag.key}
                  tag={tag}
                  selected={tags.includes(tag.key)}
                  onToggle={onToggleTag}
                />
              ))}
            </div>
            <FieldError>{errors.tags}</FieldError>
          </div>

          {/* Comment */}
          <div className="flex flex-col gap-2">
            <p id="review-comment-label" className="text-sm font-medium text-gray-700">
              {t('한 줄 후기')}{' '}
              <span className="text-gray-400 font-normal ml-1">{t('(선택)')}</span>
            </p>
            <textarea
              value={comment}
              aria-labelledby="review-comment-label"
              onChange={(e) => onCommentChange(e.target.value)}
              placeholder={t('이곳에서의 경험을 공유해 주세요.')}
              maxLength={200}
              rows={3}
              className="w-full px-3 py-2.5 text-sm text-gray-800 bg-gray-50 border border-gray-200 rounded-2xl resize-none focus:outline-none focus:border-blue-600 focus-visible:border-blue-600 dark:focus-visible:border-blue-400 placeholder:text-gray-500"
            />
            <p className="text-xs text-gray-400">
              {t('닉네임을 설정하기 전에 작성한 한마디는 익명으로 표시됩니다. 나중에 닉네임을 설정해도 기존 한마디는 계속 익명으로 남습니다.')}
            </p>
            <p className="text-xs text-gray-400 text-right">{comment.length}/200</p>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2">
            <button
              onClick={onSubmit}
              disabled={submitting}
              className="w-full py-3.5 bg-orange-500 text-white font-semibold rounded-2xl text-sm hover:bg-orange-600 enabled:active:scale-[0.96] transition disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting ? t('저장 중…') : t('추가')}
            </button>
            <button
              onClick={handleClose}
              disabled={submitting}
              className="w-full py-3 text-gray-400 text-sm hover:text-gray-600 transition-colors"
            >
              {t('다음에 하기')}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
