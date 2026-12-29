import { getLanguage, setLanguage } from '../lib/language'

/** Switches the app language on screens before login, like the button on the sign-up screen. */
export default function LanguageButton() {
  const next = getLanguage() === 'en' ? 'ko' : 'en'
  return (
    <button
      type="button"
      lang={next}
      onClick={() => setLanguage(next)}
      className="fixed right-8 z-20 flex h-9 min-w-[72px] items-center justify-center rounded-full border border-gray-200 bg-white px-3 text-[13px] font-semibold text-[#374151] dark:border-[#2c2c2e] dark:bg-[#1c1c1e] dark:text-[#c7c7cc]"
      style={{ top: 'calc(env(safe-area-inset-top) + 10px)' }}
    >
      {next === 'en' ? 'English' : '한국어'}
    </button>
  )
}
