import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle, EnvelopeSimple, Eye, EyeSlash, SpinnerGap, XCircle } from '@phosphor-icons/react'
import { sendPasswordResetReturnSignal, updatePasswordFromRecovery } from '../api/authRepository'
import { supabase } from '../lib/supabase'
import { passwordRecoverySupabase } from '../lib/passwordRecoverySupabase'
import { isEmailLinkSession } from '../domain/auth/recoverySession'
import { shakeElement, INVALID_FIELD_CLASS } from '../lib/fieldShake'
import { isCaptchaEnabled } from '../lib/captcha'
import { hasKorean, isSamePasswordError, SAME_PASSWORD_MESSAGE } from '../domain/auth/authRules'

// Let a long address wrap after the @ before breaking inside a word.
function formatEmailForWrapping(email) {
  const at = email.indexOf('@')
  if (at <= 0) return email
  return <>{email.slice(0, at)}<wbr />{email.slice(at)}</>
}

let recoveryExchangeCode = null
let recoveryExchangePromise = null

// SEC-59: once the reset email uses a one-time token hash (see
// docs/security-setup-sec59-sec64-sec65.md), set VITE_RECOVERY_TOKEN_HASH_ONLY=true
// in Vercel. Then this page only accepts a session it created itself from
// that one-time code, and ignores tokens pasted into the address bar.
const TOKEN_HASH_ONLY = import.meta.env.VITE_RECOVERY_TOKEN_HASH_ONLY === 'true'
const VERIFIED_RECOVERY_KEY = 'uvain-recovery-verified-user'

function rememberVerifiedRecovery(userId) {
  try { window.sessionStorage.setItem(VERIFIED_RECOVERY_KEY, userId) } catch { /* private mode */ }
}

function isVerifiedHere(userId) {
  try { return Boolean(userId) && window.sessionStorage.getItem(VERIFIED_RECOVERY_KEY) === userId } catch { return false }
}

let tokenHashVerification = null
function verifyTokenHashOnce(tokenHash) {
  if (tokenHashVerification?.tokenHash === tokenHash) return tokenHashVerification.promise
  const promise = passwordRecoverySupabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' })
  tokenHashVerification = { tokenHash, promise }
  return promise
}

function exchangeRecoveryCodeOnce(code) {
  if (recoveryExchangeCode === code && recoveryExchangePromise) {
    return recoveryExchangePromise
  }

  recoveryExchangeCode = code
  recoveryExchangePromise = passwordRecoverySupabase.auth.exchangeCodeForSession(code)
  return recoveryExchangePromise
}

async function getVerifiedRecoverySession() {
  const { data: { session }, error: sessionError } =
    await passwordRecoverySupabase.auth.getSession()
  if (sessionError || !session) return null

  // Ask Auth to validate the session instead of decoding claims locally. This
  // also avoids rejecting a valid recovery session because a claims/JWKS read
  // failed independently.
  const { data: { user }, error } = await passwordRecoverySupabase.auth.getUser()
  if (error || user?.id !== session.user?.id) return null
  // SEC-59: never treat a normal sign-in session as a reset session.
  if (!isEmailLinkSession(session.access_token)) return null
  if (TOKEN_HASH_ONLY && !isVerifiedHere(user.id)) return null
  return session
}

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  // Mismatch (새 비밀번호 확인) and same-as-old (새 비밀번호) show under their box,
  // which turns red and shakes; `key` restarts the shake for a repeated error.
  const [fieldError, setFieldError] = useState({ field: '', text: '', key: 0 })
  const newFieldRef = useRef(null)
  const confirmFieldRef = useRef(null)
  const showFieldError = (field, text) => setFieldError((current) => ({ field, text, key: current.key + 1 }))
  const clearFieldError = (field) => setFieldError((current) => (
    current.field === field || (field === 'both' && current.field) ? { field: '', text: '', key: current.key } : current
  ))
  useEffect(() => {
    if (fieldError.field === 'new') shakeElement(newFieldRef.current)
    if (fieldError.field === 'confirm') shakeElement(confirmFieldRef.current)
  }, [fieldError.field, fieldError.key])
  const [recoveryReady, setRecoveryReady] = useState(false)
  // The link is checked once on arrival; until then show neither the form nor the expired screen.
  const [checkingLink, setCheckingLink] = useState(true)
  const [resetCompleted, setResetCompleted] = useState(false)
  const [recoveryEmail, setRecoveryEmail] = useState('')
  const returnTokenRef = useRef('')
  const returnHomeTimerRef = useRef(null)

  useEffect(() => {
    let active = true
    const verifyRecoverySession = async () => {
      try {
        const url = new URL(window.location.href)
        returnTokenRef.current = url.searchParams.get('returnToken') || ''

        // SEC-59: the reset email's one-time code. Only this page turns it into
        // a session, so a sign-in token pasted into a link is never accepted.
        const tokenHash = url.searchParams.get('token_hash')
        if (tokenHash && url.searchParams.get('type') === 'recovery') {
          const { data: verified, error: verifyError } = await verifyTokenHashOnce(tokenHash)
          url.searchParams.delete('token_hash')
          url.searchParams.delete('type')
          window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}`)
          if (verifyError || !verified?.session) {
            console.error('Password recovery code check failed:', verifyError?.message || 'no session')
            if (active) setRecoveryReady(false)
            return
          }
          rememberVerifiedRecovery(verified.session.user.id)
          if (active) setRecoveryReady(true)
          return
        }

        const hash = new URLSearchParams(url.hash.slice(1))
        const accessToken = hash.get('access_token')
        const refreshToken = hash.get('refresh_token')

        if (!TOKEN_HASH_ONLY && hash.get('type') === 'recovery' && accessToken && refreshToken) {
          const { data: sessionData, error: sessionError } =
            await passwordRecoverySupabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            })
          if (sessionError) {
            console.error('Password recovery session setup failed:', sessionError.message)
          } else if (sessionData?.session && !isEmailLinkSession(sessionData.session.access_token)) {
            // SEC-59: tokens from a normal sign-in were placed in a reset link.
            await passwordRecoverySupabase.auth.signOut({ scope: 'local' })
            url.hash = ''
            window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}`)
            if (active) setRecoveryReady(false)
            return
          } else if (sessionData?.session) {
            url.hash = ''
            window.history.replaceState(
              window.history.state,
              '',
              `${url.pathname}${url.search}`,
            )
            if (active) setRecoveryReady(true)
            return
          }
        }

        // Keep handling reset links issued before the callback switched to
        // implicit flow. Those links still require their original PKCE verifier.
        const code = TOKEN_HASH_ONLY ? null : url.searchParams.get('code')
        if (code) {
          const { data: exchangeData, error: exchangeError } = await exchangeRecoveryCodeOnce(code)
          if (exchangeError) {
            console.error('Password recovery link exchange failed:', exchangeError.message)
          } else if (exchangeData?.session && isEmailLinkSession(exchangeData.session.access_token)) {
            url.searchParams.delete('code')
            window.history.replaceState(
              window.history.state,
              '',
              `${url.pathname}${url.search}${url.hash}`,
            )
            if (active) setRecoveryReady(true)
            return
          }
        }

        const session = await getVerifiedRecoverySession()
        if (active) setRecoveryReady(Boolean(session))
      } catch (error) {
        console.error('Password recovery session check failed:', error?.message || 'unknown error')
        if (active) setRecoveryReady(false)
      } finally {
        if (active) setCheckingLink(false)
      }
    }
    void verifyRecoverySession()

    const { data: { subscription } } = passwordRecoverySupabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY' && !TOKEN_HASH_ONLY) {
        setRecoveryReady(true)
      } else if (event === 'SIGNED_OUT') {
        setRecoveryReady(false)
      }
    })
    return () => {
      active = false
      if (returnHomeTimerRef.current) window.clearTimeout(returnHomeTimerRef.current)
      subscription.unsubscribe()
    }
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!recoveryReady) {
      setError('재설정 링크가 만료되었거나 유효하지 않습니다. 새 링크를 요청해 주세요.')
      return
    }

    if (password.length < 8) {
      setError('비밀번호는 최소 8자 이상이어야 합니다.')
      return
    }

    if (password !== confirmPassword) {
      showFieldError('confirm', '비밀번호가 일치하지 않습니다.')
      return
    }

    setLoading(true)
    try {
      const recoverySession = await getVerifiedRecoverySession()
      if (!recoverySession) {
        setRecoveryReady(false)
        throw new Error('재설정 링크가 만료되었거나 유효하지 않습니다. 새 링크를 요청해 주세요.')
      }

      await updatePasswordFromRecovery(password)
      if (returnTokenRef.current) {
        try {
          await sendPasswordResetReturnSignal(
            'complete',
            returnTokenRef.current,
            recoverySession.access_token,
          )
        } catch (signalError) {
          console.error('Could not notify the app about password reset completion:', signalError?.message || 'unknown error')
        }
      }
      const { error: otherSessionsError } =
        await passwordRecoverySupabase.auth.signOut({ scope: 'others' })
      const { error: localSignOutError } =
        await passwordRecoverySupabase.auth.signOut({ scope: 'local' })
      if (localSignOutError) throw localSignOutError
      if (otherSessionsError) console.error('Could not revoke other sessions after password reset')

      const { data: { session: appSession } } = await supabase.auth.getSession()
      if (appSession?.user?.id && appSession.user.id === recoverySession?.user?.id) {
        const { error: appSignOutError } = await supabase.auth.signOut({ scope: 'local' })
        if (appSignOutError) throw appSignOutError
      }
      setResetCompleted(true)
      returnHomeTimerRef.current = window.setTimeout(() => {
        navigate('/public', { replace: true })
      }, 5000)
    } catch (err) {
      if (isSamePasswordError(err?.message)) showFieldError('new', SAME_PASSWORD_MESSAGE)
      else setError(hasKorean(err?.message) ? err.message : '비밀번호를 변경하지 못했습니다. 잠시 후 다시 시도해 주세요.')
    } finally {
      setLoading(false)
    }
  }

  // SEC-59: show which account this link resets, so a member who opened a
  // link carrying someone else's session can tell and close the page.
  useEffect(() => {
    if (!recoveryReady) return undefined
    let active = true
    passwordRecoverySupabase.auth.getUser()
      .then(({ data }) => {
        if (active) setRecoveryEmail(typeof data?.user?.email === 'string' ? data.user.email : '')
      })
      .catch(() => {
        if (active) setRecoveryEmail('')
      })
    return () => { active = false }
  }, [recoveryReady])

  if (resetCompleted) {
    return (
      <main
        className="phone-app-shell flex min-h-[100dvh] items-center justify-center bg-white px-4 text-gray-900 dark:bg-[#121212] dark:text-white"
        role="status"
        aria-live="polite"
      >
        <div className="w-full max-w-sm px-2 text-center">
          <CheckCircle size={56} weight="fill" color="#f97316" className="mx-auto mb-4" />
          <h1 className="text-2xl font-semibold">비밀번호가 변경되었습니다</h1>
          <p className="mt-3 text-sm leading-relaxed text-gray-500 dark:text-gray-400">
            새 비밀번호로 로그인을 진행해 주세요
          </p>
        </div>
      </main>
    )
  }

  if (checkingLink) {
    return (
      <main className="phone-app-shell flex min-h-[100dvh] items-center justify-center bg-white px-4 dark:bg-[#121212]" aria-busy="true">
        <SpinnerGap size={54} weight="bold" color="#f97316" style={{ animation: 'spin 0.8s linear infinite' }} />
      </main>
    )
  }

  // Expired, already used or invalid link. While a change is being saved the
  // recovery session is signed out on purpose, so not during `loading`.
  if (!recoveryReady && !loading) {
    return (
      <main className="phone-app-shell reset-password-expired flex min-h-[100dvh] items-center justify-center bg-white px-4 text-gray-900 dark:bg-[#121212] dark:text-white">
        <div className="w-full max-w-sm px-2 text-center">
          <XCircle size={56} weight="fill" color="#ef4444" className="mx-auto mb-4" />
          <h1 className="text-2xl font-semibold">링크가 만료되었습니다</h1>
          <p className="mt-3 break-keep text-sm leading-relaxed text-gray-500 dark:text-gray-400">
            재설정 링크가 만료되었거나 이미 사용되었습니다. 새 링크를 요청해 주세요.
          </p>
          {/* Portrait: the button sits where 로그인 is on the login screen (index.css);
              the spacer keeps the text where it was. */}
          <div className="reset-expired-spacer mt-8 h-12" aria-hidden="true" />
          <button
            type="button"
            onClick={() => navigate('/login', { replace: true, state: { step: 'forgot' } })}
            className="reset-expired-action mt-8 w-full rounded-full bg-orange-500 py-3 font-semibold text-white transition-colors hover:bg-orange-600 login-button-anchor"
            style={{ '--login-button-offset': isCaptchaEnabled ? '205px' : '120px' }}
          >
            재설정 링크 보내기
          </button>
        </div>
      </main>
    )
  }

  return (
    <div className="phone-app-shell reset-password-page flex min-h-[100dvh] items-start justify-center overflow-hidden bg-white px-4 pt-[16vh]">
      <div className="reset-password-content w-full max-w-sm px-2">
        <div className="reset-password-info">
          <div className="reset-password-heading mb-8 min-h-[176px] pt-[54px] text-left">
            <h1 className="text-2xl font-semibold text-gray-900">새 비밀번호 설정</h1>
            <p className="mt-3 text-sm leading-relaxed text-gray-500">
              새 비밀번호를 입력해 주세요
            </p>
            {recoveryReady && recoveryEmail && (
              <div className="reset-password-account mt-4 rounded-lg bg-gray-50 px-3 py-2.5">
                <p className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-gray-900">
                  <EnvelopeSimple size={16} weight="fill" className="flex-shrink-0 text-orange-500" aria-hidden="true" />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{formatEmailForWrapping(recoveryEmail)}</span>
                </p>
                <p className="mt-1 text-xs leading-relaxed text-gray-500">
                  본인의 이메일이 아닌가요? 비밀번호를 바꾸지 말고 화면을 닫아주세요.
                </p>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="reset-password-form space-y-4">
            <div>
            <div ref={newFieldRef} className="relative">
              <ResetField label="새 비밀번호" invalid={fieldError.field === 'new'}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    clearFieldError('both')
                  }}
                  className={`${inputClass} pr-9`}
                  autoComplete="new-password"
                  required
                />
              </ResetField>
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 표시'}
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-gray-500"
              >
                {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {fieldError.field === 'new' && (
              <p role="alert" className="field-error-text">{fieldError.text}</p>
            )}
            </div>

            <div>
            <div ref={confirmFieldRef} className="relative">
              <ResetField label="새 비밀번호 확인" invalid={fieldError.field === 'confirm'}>
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value)
                    clearFieldError('confirm')
                  }}
                  className={`${inputClass} pr-9`}
                  autoComplete="new-password"
                  required
                />
              </ResetField>
              <button
                type="button"
                onClick={() => setShowConfirmPassword((visible) => !visible)}
                aria-label={showConfirmPassword ? '비밀번호 숨기기' : '비밀번호 표시'}
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-gray-500"
              >
                {showConfirmPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {fieldError.field === 'confirm' && (
              <p role="alert" className="field-error-text">{fieldError.text}</p>
            )}
            </div>

            {error && <p role="alert" className="text-sm text-red-500">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="reset-password-submit mt-5 w-full rounded-full bg-orange-500 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-orange-600 disabled:opacity-50"
            >
              {loading ? '변경 중…' : '비밀번호 변경'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

function ResetField({ label, children, invalid = false }) {
  return (
    <label className={`${invalid ? `${INVALID_FIELD_CLASS} ` : ''}flex h-[54px] cursor-text flex-col justify-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-2 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600`}>
      <span className="text-xs font-normal leading-none text-gray-500">{label}</span>
      {children}
    </label>
  )
}

const inputClass =
  'w-full border-none bg-white p-0 text-sm text-gray-900 outline-none placeholder:text-transparent focus:outline-none'
