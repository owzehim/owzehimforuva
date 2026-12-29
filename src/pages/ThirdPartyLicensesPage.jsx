import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CaretLeft } from '@phosphor-icons/react'
import { getLanguage } from '../lib/language'

export default function ThirdPartyLicensesPage({ embedded = false, languageOverride }) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const language = languageOverride || (['ko', 'en'].includes(searchParams.get('lang')) ? searchParams.get('lang') : getLanguage())
  const copy = language === 'ko'
    ? {
        back: '뒤로',
        title: '오픈소스 라이선스',
        loading: '라이선스 목록을 불러오는 중',
        error: '라이선스 목록을 불러오지 못했습니다. 앱을 빌드한 뒤 다시 확인해 주세요.',
      }
    : {
        back: 'Back',
        title: 'Open-source licenses',
        loading: 'Loading licenses',
        error: 'The license list is unavailable. Check again after the app has been built.',
      }
  const [licenseText, setLicenseText] = useState('')
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    let cancelled = false

    fetch('/third-party-licenses.md')
      .then((response) => {
        if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
          throw new Error('License file is unavailable')
        }
        return response.text()
      })
      .then((text) => {
        if (!cancelled) setLicenseText(text)
      })
      .catch(() => {
        if (!cancelled) setLoadError(true)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const licenseContent = loadError ? (
    <p className="text-sm text-gray-500 dark:text-gray-400">{copy.error}</p>
  ) : licenseText ? (
    <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-6">
      {licenseText}
    </pre>
  ) : (
    <p className="text-sm text-gray-500 dark:text-gray-400">{copy.loading}</p>
  )

  if (embedded) {
    return (
      <article id="legal-document-content" className="legal-document-content mx-auto max-w-3xl px-5 py-7 sm:px-8">
        <h1 className="mb-5 text-2xl font-bold">{copy.title}</h1>
        {licenseContent}
      </article>
    )
  }

  return (
    <main
      className="legal-page min-h-dvh bg-white text-gray-900 dark:bg-[#121212] dark:text-white"
      onDragStart={(event) => event.preventDefault()}
      style={{ touchAction: 'pan-x pan-y pinch-zoom' }}
    >
      <header className="legal-page-controls sticky top-0 z-10 border-b border-gray-100 bg-white/95 px-4 backdrop-blur dark:border-[#2c2c2e] dark:bg-[#121212]/95">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="fixed left-[14px] z-20 flex h-11 w-11 items-center justify-center text-[#374151] dark:text-[#c7c7cc]"
          style={{ top: 'calc(env(safe-area-inset-top) + 6px)' }}
          aria-label={copy.back}
        >
          <CaretLeft size={24} weight="bold" />
        </button>
        <div style={{ height: 'calc(env(safe-area-inset-top) + 56px)' }} />
      </header>
      <article id="legal-document-content" className="legal-document-content mx-auto max-w-3xl px-5 py-7 sm:px-8">
        <h1 className="mb-5 text-2xl font-bold">{copy.title}</h1>
        {licenseContent}
      </article>
    </main>
  )
}
