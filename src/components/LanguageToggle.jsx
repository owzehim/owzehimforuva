import { setLanguage, useLanguage } from '../lib/language'

// Each language is always written in itself, so it can be found from the other one.
const OPTIONS = [
  { value: 'ko', label: '한국어' },
  { value: 'en', label: 'English' },
]

/**
 * The app language, in the same style as ThemeToggle. value and onChange: for a
 * page that can show another language than the app (the legal documents).
 */
export default function LanguageToggle({ value: shown, onChange = setLanguage }) {
  const appLanguage = useLanguage()
  const language = shown ?? appLanguage

  return (
    <div className="grid grid-cols-2 gap-1 rounded-full border border-gray-200 bg-gray-100 p-1 dark:border-gray-700 dark:bg-gray-900">
      {OPTIONS.map(({ value, label }) => {
        const active = language === value
        return (
          <button
            key={value}
            type="button"
            lang={value}
            onClick={() => onChange(value)}
            className={
              'flex h-9 items-center justify-center rounded-full text-xs font-semibold transition-colors ' +
              (active
                ? 'bg-[white] text-gray-950 shadow-sm dark:bg-gray-700 dark:text-white'
                : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white')
            }
            aria-pressed={active}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}
