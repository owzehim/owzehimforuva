import { richTextToPlainText } from '../../lib/sanitizeHtml'
import { CRITERIA_LABEL_MAX, normalizeReviewCriteria } from '../../domain/reviewCriteria'
import { hasText } from '../../domain/englishTexts'

const BOX_CLASS = 'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm'

// The rich-text editor makes a new <div> or <br> for each line.
const plainLines = (html) => richTextToPlainText(html.replace(/<br\s*\/?>|<(div|p|li)\b[^>]*>/gi, (tag) => `\n${tag}`))

/** 한국어 / English at the top of the event and place forms. */
export function FormLanguageSwitch({ language, onChange, progress }) {
  return (
    <div className="grid grid-cols-2 gap-1 rounded-full border border-gray-200 bg-gray-100 p-1 dark:border-gray-700 dark:bg-gray-900">
      {['ko', 'en'].map((value) => {
        const active = language === value
        return (
          <button
            key={value}
            type="button"
            onClick={() => onChange(value)}
            aria-pressed={active}
            className={
              'flex h-9 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors ' +
              (active
                ? 'bg-[white] text-gray-950 shadow-sm dark:bg-gray-700 dark:text-white'
                : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white')
            }
          >
            {value === 'ko' ? '한국어' : 'English'}
            {value === 'en' && progress.total > 0 && (
              <span className="font-medium tabular-nums">{progress.done}/{progress.total}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** Marks a list item that has English texts. */
export function EnglishBadge({ item }) {
  if (!Object.keys(item.texts_en || {}).length) return null
  return (
    <span className="ml-1.5 inline-flex rounded-full bg-emerald-50 px-1.5 py-0.5 align-middle text-[11px] font-medium text-emerald-700">
      EN
    </span>
  )
}

function KoreanText({ children }) {
  return (
    <p lang="ko" className="mb-1.5 whitespace-pre-line break-words rounded-lg bg-gray-100 px-3 py-2 text-sm text-gray-700">
      {children}
    </p>
  )
}

/**
 * The English side of a form: one box per text, with the Korean above it.
 * fields: [{ name, label, type: 'line' | 'text' | 'rich' }]. RichEditor comes
 * from the page, so both languages are typed in the same editor.
 * children: more boxes, such as the English pictures of an event.
 */
export default function EnglishTexts({ form, setForm, fields, RichEditor, editorKey, children }) {
  const texts = form.texts_en || {}
  const setText = (name, value) => setForm((f) => ({ ...f, texts_en: { ...f.texts_en, [name]: value } }))
  const criteria = normalizeReviewCriteria(form.review_criteria)
  const setCriterion = (index, value) => setForm((f) => {
    const names = [0, 1, 2, 3].map((slot) => f.texts_en?.review_criteria?.[slot] || '')
    names[index] = value
    return { ...f, texts_en: { ...f.texts_en, review_criteria: names } }
  })

  return (
    <div className="space-y-4">
      {fields.map(({ name, label, type }) => (
        <div key={name}>
          <label htmlFor={type === 'rich' ? undefined : `english-${name}`} className="mb-1 block text-sm text-gray-500">{label}</label>
          {hasText(form[name]) && <KoreanText>{type === 'rich' ? plainLines(form[name]) : form[name]}</KoreanText>}
          {type === 'rich' && (
            <RichEditor key={`${editorKey}-${name}`} label={label} value={texts[name] || ''} onChange={(value) => setText(name, value)} rows={2} />
          )}
          {type === 'text' && (
            <textarea id={`english-${name}`} value={texts[name] || ''} onChange={(e) => setText(name, e.target.value)} rows={2} className={BOX_CLASS} />
          )}
          {type === 'line' && (
            <input id={`english-${name}`} value={texts[name] || ''} onChange={(e) => setText(name, e.target.value)} className={BOX_CLASS} />
          )}
        </div>
      ))}
      {criteria && (
        <div>
          <span className="mb-1 block text-sm text-gray-500">멤버 평가 항목</span>
          <div className="space-y-2">
            {criteria.map((entry, index) => (
              <div key={index} className="grid grid-cols-2 items-center gap-2">
                <label htmlFor={`english-criterion-${index}`} lang="ko" className="break-words text-sm text-gray-700">{entry.label}</label>
                <input
                  id={`english-criterion-${index}`}
                  value={texts.review_criteria?.[index] || ''}
                  maxLength={CRITERIA_LABEL_MAX}
                  onChange={(e) => setCriterion(index, e.target.value)}
                  className={BOX_CLASS}
                />
              </div>
            ))}
          </div>
        </div>
      )}
      {children}
      <p className="text-xs text-gray-500">비워 두면 한국어로 표시됩니다.</p>
    </div>
  )
}
