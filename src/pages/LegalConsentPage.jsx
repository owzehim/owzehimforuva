import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, CircleNotch, X } from '@phosphor-icons/react'
import { supabase } from '../lib/supabase'
import { LEGAL_DOCUMENT_VERSION, legalDocuments } from '../content/legalDocuments'
import { useModalFocus } from '../hooks/useModalFocus'
import { useDocumentLanguage } from '../hooks/useDocumentLanguage'
import LoadingIndicator from '../components/LoadingIndicator'
import { loadNewestVersion, onUpdateReady } from '../lib/appUpdate'
import { shouldAutoLoadNewestVersion, rememberAutoLoadAttempt } from '../domain/legalVersionUpdate'

const DOCUMENT_KEYS = ['terms', 'privacy', 'community']
const RELOAD_WAIT_MS = 10_000

export default function LegalConsentPage({ onAccepted, onRetry, requiredVersion = null, statusError = false }) {
  const navigate = useNavigate()
  const [language, setLanguage] = useState('ko')
  useDocumentLanguage(language)
  const [activeDocumentKey, setActiveDocumentKey] = useState(null)
  const [checked, setChecked] = useState({ terms: false, privacy: false, community: false })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  // This app version still has the old texts. The checkboxes are never shown
  // then: the reload into the new version would clear them again.
  const outdated = !statusError && Boolean(requiredVersion) && requiredVersion !== LEGAL_DOCUMENT_VERSION
  // 'idle' | 'loading' (fetching the newest app version) | 'failed'
  const [versionUpdate, setVersionUpdate] = useState(outdated ? 'loading' : 'idle')
  const labels = useMemo(() => language === 'ko'
    ? {
        title: '이용 정책이 업데이트되었습니다',
        subtitle: '계속 이용하려면 아래 최신 문서를 확인하고 동의해 주세요.',
        terms: '이용약관',
        privacy: '개인정보 처리방침',
        community: '커뮤니티 가이드라인',
        read: '전문 보기',
        agree: (name) => `${name}에 동의합니다`,
        acknowledgePrivacy: '개인정보 처리방침을 읽고 확인했습니다',
        submit: '동의하고 계속',
        retry: '다시 확인',
        loadError: '동의 상태를 확인하지 못했습니다. 다시 시도해 주세요.',
        saveError: '동의 내용을 저장하지 못했습니다. 다시 시도해 주세요.',
        updateFailed: '약관 정보를 불러올 수 없습니다. 인터넷 연결을 확인해 주세요.',
        working: '저장 중',
      }
    : {
        title: 'Our policies have been updated',
        subtitle: 'Please review and accept the latest documents to continue.',
        terms: 'Terms and Conditions',
        privacy: 'Privacy Policy',
        community: 'Community Guidelines',
        read: 'Read full text',
        agree: (name) => `I agree to the ${name}`,
        acknowledgePrivacy: 'I have read the Privacy Policy',
        submit: 'Accept and continue',
        retry: 'Check again',
        loadError: 'We could not check your consent status. Please try again.',
        saveError: 'We could not save your consent. Please try again.',
        updateFailed: "We couldn't load the policy information. Please check your internet connection.",
        working: 'Saving',
      }, [language])
  const allChecked = DOCUMENT_KEYS.every((key) => checked[key])

  // The app is older than the documents the server requires: load the newest
  // version here instead of asking the member to close and reopen the app.
  // byHand: the member tapped 다시 확인, so the reload-loop guard does not apply.
  const startVersionUpdate = useCallback(async (version, { byHand = false } = {}) => {
    if (!byHand && !shouldAutoLoadNewestVersion(version, LEGAL_DOCUMENT_VERSION)) {
      setVersionUpdate('failed')
      return
    }
    setError('')
    setVersionUpdate('loading')
    // Remember the attempt only when the page really reloads, so a failure
    // caused by no connection can be retried as soon as it comes back.
    const result = await loadNewestVersion({ beforeApply: () => rememberAutoLoadAttempt(version) })
    // The page normally reloads now. If it does not, never stay on the loading screen.
    if (result === 'applied') await new Promise((resolve) => setTimeout(resolve, RELOAD_WAIT_MS))
    setVersionUpdate('failed')
  }, [])

  // Like the app's offline screen: once the connection is back, or a slow
  // download finishes after all, try again by itself.
  useEffect(() => {
    if (versionUpdate !== 'failed') return undefined
    const retry = () => startVersionUpdate(requiredVersion || 'unknown')
    window.addEventListener('online', retry)
    const stopListening = onUpdateReady(retry)
    return () => {
      window.removeEventListener('online', retry)
      stopListening()
    }
  }, [versionUpdate, requiredVersion, startVersionUpdate])

  useEffect(() => {
    if (!outdated) return undefined
    let cancelled = false
    Promise.resolve().then(() => { if (!cancelled) startVersionUpdate(requiredVersion) })
    return () => { cancelled = true }
  }, [outdated, requiredVersion, startVersionUpdate])

  const toggle = (key) => setChecked((current) => ({ ...current, [key]: !current[key] }))

  const accept = async () => {
    if (!allChecked || submitting) return
    setSubmitting(true)
    setError('')
    let data
    let invokeError
    try {
      ({ data, error: invokeError } = await supabase.functions.invoke('manage-legal-consent', {
        body: { action: 'accept', documentKeys: DOCUMENT_KEYS, documentVersion: LEGAL_DOCUMENT_VERSION },
      }))
    } catch (requestError) {
      invokeError = requestError
    }
    setSubmitting(false)
    // GDPR-21: the server refuses consent to an outdated text (409).
    const mismatch = data?.code === 'version_mismatch' ||
      (invokeError?.context?.status === 409)
    if (mismatch) {
      // The documents changed while this screen was open.
      startVersionUpdate('unknown')
      return
    }
    if (invokeError || data?.success !== true) {
      setError(labels.saveError)
      return
    }
    onAccepted()
    navigate('/member', { replace: true })
  }

  if (versionUpdate === 'loading') {
    return <main data-legal-consent-screen><LoadingIndicator fullScreen /></main>
  }

  const names = { terms: labels.terms, privacy: labels.privacy, community: labels.community }

  return (
    <main data-legal-consent-screen className="flex min-h-dvh flex-col bg-gray-50 px-4 py-8 text-gray-900 dark:bg-[#121212] dark:text-white">
      <button
        type="button"
        onClick={() => setLanguage((current) => current === 'ko' ? 'en' : 'ko')}
        className="fixed right-8 top-[calc(env(safe-area-inset-top)+10px)] z-20 flex h-9 min-w-[72px] items-center justify-center rounded-md border border-gray-200 bg-white px-3 text-[13px] font-semibold text-gray-700 dark:border-gray-700 dark:bg-[#1c1c1e] dark:text-gray-200"
      >
        {language === 'ko' ? 'English' : '한국어'}
      </button>
      <section className="mx-auto my-auto max-w-xl rounded-2xl bg-white p-5 pt-[30px] shadow-sm dark:bg-[#1c1c1e] sm:p-7 sm:pt-[30px]">
        <div>
          <h1 className="text-xl font-bold">{labels.title}</h1>
          <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-300">{labels.subtitle}</p>
        </div>

        <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
          {language === 'ko' ? '문서 버전' : 'Document version'}: {LEGAL_DOCUMENT_VERSION}
        </p>

        {statusError ? (
          <div className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300" role="alert">
            <p>{labels.loadError}</p>
            <button type="button" onClick={onRetry} className="mt-3 font-semibold underline">{labels.retry}</button>
          </div>
        ) : versionUpdate === 'failed' ? (
          <div className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300" role="alert">
            <p>{labels.updateFailed}</p>
            <button type="button" onClick={() => startVersionUpdate(requiredVersion || 'unknown', { byHand: true })} className="mt-3 font-semibold underline">{labels.retry}</button>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {DOCUMENT_KEYS.map((key) => {
              return (
                <section key={key} className="rounded-xl border border-gray-200 dark:border-gray-700">
                  <div className="flex items-center gap-3 p-4">
                    <input
                      id={`consent-${key}`}
                      type="checkbox"
                      checked={checked[key]}
                      onChange={() => toggle(key)}
                      className="h-5 w-5 shrink-0 accent-orange-500"
                    />
                    <label htmlFor={`consent-${key}`} className="flex-1 text-sm font-semibold">
                      {/* GDPR-19: the Privacy Policy is acknowledged, not agreed to. */}
                      {key === 'privacy' ? labels.acknowledgePrivacy : labels.agree(names[key])}
                    </label>
                    <button
                      type="button"
                      onClick={() => setActiveDocumentKey(key)}
                      className="shrink-0 text-xs font-semibold text-orange-600 underline underline-offset-2 dark:text-orange-400"
                    >
                      {labels.read}
                    </button>
                  </div>
                </section>
              )
            })}
          </div>
        )}

        <div className="pt-8">
          {error && versionUpdate === 'idle' && <p className="mb-3 text-sm text-red-600 dark:text-red-400" role="alert">{error}</p>}

          <button
            type="button"
            disabled={!allChecked || submitting || statusError || versionUpdate !== 'idle'}
            onClick={accept}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:bg-gray-300 dark:disabled:bg-gray-700"
          >
            {submitting ? <><CircleNotch size={18} className="animate-spin" />{labels.working}</> : <><Check size={18} />{labels.submit}</>}
          </button>
        </div>

        <button type="button" onClick={async () => { await supabase.auth.signOut(); navigate('/login', { replace: true }) }} className="mt-4 w-full py-2 text-sm font-medium text-gray-500">
          {language === 'ko' ? '로그아웃하고 나중에 하기' : 'Sign out and do this later'}
        </button>
      </section>
      {activeDocumentKey && (
        <LegalDocumentModal
          document={legalDocuments[activeDocumentKey]}
          language={language}
          onClose={() => setActiveDocumentKey(null)}
        />
      )}
    </main>
  )
}

function LegalDocumentModal({ document, language, onClose }) {
  const content = language === 'ko' ? document.ko : document
  const dialogRef = useRef(null)
  const handleDialogKeyDown = useModalFocus(dialogRef, onClose)

  return (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/60 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-consent-document-title"
        ref={dialogRef}
        tabIndex={-1}
        onKeyDown={handleDialogKeyDown}
        className="flex max-h-[82dvh] w-full max-w-[720px] flex-col overflow-hidden rounded-lg border border-gray-200 bg-white text-gray-900 shadow-2xl dark:border-gray-700 dark:bg-[#1c1c1e] dark:text-white"
      >
        <header className="flex items-start justify-between gap-3 border-b border-gray-100 p-4 dark:border-gray-700">
          <div>
            <h2 id="legal-consent-document-title" className="text-lg font-bold">{content.title}</h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {language === 'ko' ? '시행일' : 'Effective Date'}: {content.effectiveDate}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={language === 'ko' ? '닫기' : 'Close'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-700 dark:bg-[#2c2c2e] dark:text-gray-200"
          >
            <X size={18} />
          </button>
        </header>
        <div
          className="legal-document-content overflow-y-auto overscroll-contain px-4 py-4"
          tabIndex={0}
          aria-label={language === 'ko' ? '약관 본문' : 'Policy document text'}
        >
          {content.body.split('\n').map((line, index) => (
            <p
              key={`${content.title}-${index}`}
              className={`mb-3 whitespace-pre-wrap text-[13px] leading-relaxed text-gray-700 dark:text-gray-200 ${line.trim() ? '' : 'min-h-px'}`}
            >
              {line}
            </p>
          ))}
        </div>
      </section>
    </div>
  )
}
