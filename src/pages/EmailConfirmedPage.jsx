import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle, XCircle } from '@phosphor-icons/react'
import { emailLinkSupabase } from '../lib/emailLinkSupabase'
import { resendConfirmationEmail, sendEmailConfirmationReturnSignal } from '../api/authRepository'
import { CONFIRMATION_EVENT_KEY } from '../domain/auth/emailConfirmationReturn'
import LoadingIndicator from '../components/LoadingIndicator'
import CaptchaChallenge from '../components/CaptchaChallenge'
import { isCaptchaEnabled } from '../lib/captcha'
import { hasAppAccessClaim, koreanAuthError } from '../domain/auth/authRules'

const copy = {
  successTitle: '인증이 완료되었습니다',
  successMessage: '앱에서 로그인을 진행해 주세요',
  successTitleEn: 'Email verification is complete',
  successMessageEn: 'Please log in in the app',
  errorTitle: '\uC774\uBA54\uC77C \uC778\uC99D\uC774 \uC2E4\uD328\uD558\uC600\uC2B5\uB2C8\uB2E4.',
  errorMessage: '\uC778\uC99D \uB9C1\uD06C\uAC00 \uB9CC\uB8CC\uB418\uC5C8\uAC70\uB098 \uC774\uBBF8 \uC0AC\uC6A9\uB418\uC5C8\uC2B5\uB2C8\uB2E4.\n\uC0C8 \uC778\uC99D \uB9C1\uD06C\uB97C \uC694\uCCAD\uD55C \uB4A4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694.',
}

function announceConfirmationFinished(status, returnToken) {
  try {
    window.localStorage.setItem(
      CONFIRMATION_EVENT_KEY,
      JSON.stringify({ status, returnToken, at: Date.now() }),
    )
  } catch {
    // The callback page still redirects itself if browser storage is disabled.
  }
  if (returnToken) {
    // Retry a transient handoff failure; showing the result never depends on it.
    const publish = async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await sendEmailConfirmationReturnSignal('complete', returnToken, status)
          return
        } catch {
          if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)))
        }
      }
    }
    void publish()
  }
}

export default function EmailConfirmedPage() {
  const navigate = useNavigate()
  const [status, setStatus] = useState('verifying')
  const [returnToken] = useState(() => new URLSearchParams(window.location.search).get('returnToken') || '')
  const [email, setEmail] = useState('')
  const [captchaToken, setCaptchaToken] = useState('')
  const [captchaResetKey, setCaptchaResetKey] = useState(0)
  const [resending, setResending] = useState(false)
  const [resendMessage, setResendMessage] = useState('')
  const [resendError, setResendError] = useState('')

  const finish = useCallback((nextStatus) => {
    announceConfirmationFinished(nextStatus, returnToken)
    setStatus(nextStatus)
  }, [returnToken])

  useEffect(() => {
    let cancelled = false

    const verifyEmail = async () => {
      try {
        const params = new URLSearchParams(window.location.search)
        const cameFromVerifiedLink = params.has('code')

        // emailLinkSupabase reads the link's session from the URL when it
        // starts (in memory only; the stored app login is never touched).
        const result = await emailLinkSupabase.auth.getSession()
        if (result.error && !cameFromVerifiedLink) throw result.error
        const session = result.data?.session || null

        if (cancelled) return

        // Do not treat an already-authenticated app session as an email-link
        // session when a supplied app token was deliberately ignored above.
        if (hasAppAccessClaim(session?.access_token)) {
          finish('error')
          return
        }

        if (!session) {
          if (cameFromVerifiedLink) {
            // Supabase only redirects here with a code after confirming the
            // email. A different browser has no PKCE verifier to create a
            // session, so the user can finish the pending registration by logging in.
            window.history.replaceState({}, document.title, window.location.pathname)
            finish('success')
          } else {
            finish('error')
          }
          return
        }
        if (session.user?.user_metadata?.registration) {
          const { data: registrationResult, error: registrationError } =
            await emailLinkSupabase.functions.invoke('complete-member-registration')

          if (registrationError || !registrationResult?.success) {
            console.error(
              'Email was confirmed, but member registration could not be completed:',
              registrationError || registrationResult?.message,
            )
            await emailLinkSupabase.auth.signOut({ scope: 'local' })
            if (!cancelled) finish('registration_error')
            return
          }
        } else {
          const { data: emailChangeResult, error: emailChangeError } =
            await emailLinkSupabase.functions.invoke('finalize-pending-email')
          if (emailChangeError || !emailChangeResult?.success) {
            console.error(
              'Email was confirmed, but the pending email change could not be finalized:',
              emailChangeError || emailChangeResult?.message,
            )
            await emailLinkSupabase.auth.signOut({ scope: 'local' })
            if (!cancelled) finish('email_change_error')
            return
          }
        }

        await emailLinkSupabase.auth.signOut({ scope: 'local' })
        if (!cancelled) finish('success')
      } catch {
        if (!cancelled) finish('error')
      }
    }

    verifyEmail()
    return () => { cancelled = true }
  }, [finish])

  const visibleStatus = status
  const isVerifying = visibleStatus === 'verifying'
  const isSuccess = visibleStatus === 'success'
  const isError = !isVerifying && !isSuccess
  const isRegistrationError = visibleStatus === 'registration_error'
  const isEmailChangeError = visibleStatus === 'email_change_error'
  const isEnglish = navigator.language?.toLowerCase().startsWith('en')
  const title = isSuccess
      ? (isEnglish ? copy.successTitleEn : copy.successTitle)
      : visibleStatus === 'registration_error'
        ? '이메일 인증은 완료되었으나, 회원 정보 등록에 실패했습니다'
        : visibleStatus === 'email_change_error'
          ? '이메일 인증은 완료되었지만, 이메일 주소를 변경하지 못했습니다.'
        : copy.errorTitle
  const message = isSuccess
      ? (isEnglish ? copy.successMessageEn : copy.successMessage)
      : visibleStatus === 'registration_error'
        ? '로그인해 주시면 가입 절차를 다시 시도합니다. 문제가 지속되면 운영진에게 문의해 주세요.'
        : visibleStatus === 'email_change_error'
          ? '페이지를 새로고침해 다시 시도해 주세요. 문제가 계속되면 운영진에게 문의해 주세요.'
        : copy.errorMessage

  if (isVerifying) return <main><LoadingIndicator fullScreen /></main>

  const goHome = () => navigate('/public', { replace: true })
  const resendDisabled = resending || !email.trim() || (isCaptchaEnabled && !captchaToken)
  const homeLabel = isEnglish ? 'Return to homepage' : '홈 화면으로 이동'
  const isLinkError = isError && !isRegistrationError && !isEmailChangeError

  return (
    <main
      className={`phone-app-shell email-confirmed-page result-page ${isLinkError ? 'result-page-form ' : ''}login-button-anchor flex min-h-[100dvh] items-center justify-center bg-white px-4 text-gray-900 dark:bg-[#121212] dark:text-white`}
      style={{ '--login-button-offset': isCaptchaEnabled ? '205px' : '120px' }}
    >
      <div className={`email-confirmed-panel w-full max-w-sm px-2 text-center${isError ? ' email-confirmed-error' : ''}`}>
        <div className="email-confirmed-info result-info">
          {isLinkError
            ? <XCircle size={56} weight="fill" color="#ef4444" />
            : <CheckCircle size={56} weight="fill" color="#f97316" />}
          <h1 className="break-keep text-2xl font-semibold">{title}</h1>
          <p className="whitespace-pre-line break-keep text-sm leading-relaxed text-gray-500 dark:text-gray-400">{message}</p>
          {isLinkError && (
            <div className="result-fields">
              <label className="email-confirmed-email-field flex h-[54px] w-full cursor-text flex-col justify-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-left focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600 dark:border-[#2c2c2e] dark:bg-[#111111]">
                <span className="text-xs font-normal leading-none text-gray-500 dark:text-gray-400">
                  {isEnglish ? 'Email *' : '이메일 *'}
                </span>
                <input
                  id="confirmation-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="w-full border-none bg-white p-0 text-sm text-gray-900 outline-none focus:outline-none dark:bg-[#111111] dark:text-white"
                />
              </label>
              {isCaptchaEnabled && (
                <CaptchaChallenge
                  onVerify={setCaptchaToken}
                  resetKey={captchaResetKey}
                />
              )}
            </div>
          )}
        </div>
        {!isLinkError && <div className="result-spacer" aria-hidden="true" />}
        <div className={`result-actions${isError ? ' email-confirmed-actions' : ''}`}>
          {isSuccess && (
            <button type="button" onClick={goHome} className="result-primary">{homeLabel}</button>
          )}
          {isRegistrationError && (
            <button type="button" onClick={() => navigate('/login', { replace: true })} className="result-primary">
              로그인하기
            </button>
          )}
          {isEmailChangeError && (
            <button type="button" onClick={() => window.location.reload()} className="result-primary">
              다시 시도
            </button>
          )}
          {isLinkError && (
            <>
              <div className="form-message-slot">
                {resendError && <p role="alert" className="text-red-600 dark:text-red-400">{resendError}</p>}
                {!resendError && resendMessage && <p role="status" className="text-green-700 dark:text-green-500">{resendMessage}</p>}
              </div>
              <button
                type="button"
                disabled={resendDisabled}
                onClick={async () => {
                  setResending(true)
                  setResendMessage('')
                  setResendError('')
                  try {
                    await resendConfirmationEmail(email, captchaToken, returnToken)
                    setResendMessage('인증 이메일을 다시 보냈습니다.')
                  } catch (error) {
                    setResendError(koreanAuthError(error.message))
                  } finally {
                    setResending(false)
                    if (isCaptchaEnabled) {
                      setCaptchaToken('')
                      setCaptchaResetKey((key) => key + 1)
                    }
                  }
                }}
                className="result-primary"
              >
                {resending ? '전송 중…' : '인증 이메일 다시 보내기'}
              </button>
            </>
          )}
          {isError && (
            <button type="button" onClick={goHome} className="result-secondary">홈 화면으로 이동</button>
          )}
        </div>
      </div>
    </main>
  )
}
