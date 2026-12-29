import { useEffect, useRef, useState } from 'react'
import { Image as ImageIcon, Trash } from '@phosphor-icons/react'
import { useModalFocus } from '../hooks/useModalFocus'
import { t } from '../lib/language'

/** Bottom sheet in Settings: choose a new profile photo or delete it. */
export default function ProfilePhotoSheet({ onPick, onDelete, onClose }) {
  const sheetRef = useRef(null)
  const [shown, setShown] = useState(false)
  const handleKeyDown = useModalFocus(sheetRef, onClose)

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setShown(true))
    return () => window.cancelAnimationFrame(frame)
  }, [])

  const rowClass = 'flex min-h-[52px] w-full items-center gap-3 px-4 py-3 text-left text-[15px] font-medium active:bg-gray-200 dark:active:bg-[#2c2c2e]'
  return (
    <div className="fixed inset-0 z-[60]">
      <div
        className="absolute inset-0 bg-gray-900/45 transition-opacity duration-200"
        style={{ opacity: shown ? 1 : 0 }}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={sheetRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-photo-sheet-title"
        onKeyDown={handleKeyDown}
        className="slide-motion absolute bottom-0 left-1/2 w-full max-w-[480px] rounded-t-3xl bg-white px-5 pt-6 shadow-xl outline-none transition-transform duration-300 dark:bg-[#1f1f22]"
        style={{
          transform: `translate(-50%, ${shown ? '0' : '100%'})`,
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 24px)',
          transitionTimingFunction: 'cubic-bezier(0.4,0,0.2,1)',
        }}
      >
        <h2 id="profile-photo-sheet-title" className="text-center text-lg font-bold leading-snug text-gray-900 dark:text-white">{t('프로필 사진')}</h2>
        <div className="mt-4 divide-y divide-gray-200 overflow-hidden rounded-2xl border border-gray-100 bg-gray-50 dark:divide-[#2c2c2e]">
          <button type="button" onClick={onPick} className={`${rowClass} text-gray-900 dark:text-white`}>
            <ImageIcon size={21} weight="bold" className="flex-shrink-0 text-gray-500 dark:text-gray-400" aria-hidden="true" />
            {t('사진 선택')}
          </button>
          <button type="button" onClick={onDelete} className={`${rowClass} text-red-600 dark:text-red-400`}>
            <Trash size={21} weight="bold" className="flex-shrink-0" aria-hidden="true" />
            {t('사진 삭제')}
          </button>
        </div>
        <button type="button" onClick={onClose} className="mt-4 h-[50px] w-full rounded-full bg-gray-100 text-[15px] font-semibold text-gray-900 active:bg-gray-200 dark:bg-[#2c2c2e] dark:text-white">
          {t('취소')}
        </button>
      </div>
    </div>
  )
}
