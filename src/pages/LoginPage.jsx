import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CaretLeft, Eye, EyeSlash } from '@phosphor-icons/react'
import { useLogin } from '../hooks/useLogin'
import CaptchaChallenge from '../components/CaptchaChallenge'
import { isCaptchaEnabled } from '../lib/captcha'
import { shakeElement, INVALID_FIELD_CLASS, VALID_FIELD_CLASS } from '../lib/fieldShake'
import { getLanguage, t } from '../lib/language'
import { tNodes } from '../lib/translateNodes'
import GlassSettings from '../components/GlassSettings'

const KEYBOARD_CLOSE_DELAY_MS = 360

export default function LoginPage() {
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const [captchaToken, setCaptchaToken] = useState('')
  const [captchaResetKey, setCaptchaResetKey] = useState(0)
  const otpInputRef = useRef(null)
  const otpRequestStartedRef = useRef(false)
  const {
    step,
    email,
    setEmail,
    password,
    setPassword,
    otp,
    otpSent,
    setOtp,
    loading,
    fieldError,
    fieldErrorRef,
    clearFieldError,
    passwordError,
    passwordErrorKey,
    clearPasswordError,
    resendSuccess,
    resetSuccess,
    handleCredentialsSubmit,
    handleOtpSubmit,
    handleRequestOtp,
    handleResendOtp,
    handleResendConfirmation,
    handleForgotPassword,
    handlePasswordResetSubmit,
    handleBack,
  } = useLogin()

  const isStandaloneStep = step === 'otp' || step === 'forgot'

  const passwordFieldRef = useRef(null)
  useEffect(() => {
    if (passwordError) shakeElement(passwordFieldRef.current)
  }, [passwordError, passwordErrorKey])
  const resetCaptcha = () => {
    setCaptchaToken('')
    setCaptchaResetKey((key) => key + 1)
  }
  const handleRequestOtpRef = useRef(handleRequestOtp)
  useEffect(() => {
    handleRequestOtpRef.current = handleRequestOtp
  }, [handleRequestOtp])

  useEffect(() => {
    if (step !== 'otp') {
      otpRequestStartedRef.current = false
      return
    }
    if (otpSent || loading || (isCaptchaEnabled && !captchaToken) || otpRequestStartedRef.current) return

    otpRequestStartedRef.current = true
    const token = captchaToken
    void (async () => {
      try {
        otpInputRef.current?.focus({ preventScroll: true })
        await handleRequestOtpRef.current(token)
      } finally {
        otpRequestStartedRef.current = false
        if (isCaptchaEnabled) {
          setCaptchaToken('')
          setCaptchaResetKey((key) => key + 1)
        }
      }
    })()
  }, [step, otpSent, loading, captchaToken])

  useEffect(() => {
    if (step !== 'otp' || !otpSent || loading) return undefined
    const frame = requestAnimationFrame(() => otpInputRef.current?.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(frame)
  }, [step, otpSent, loading, captchaResetKey])

  const submitCredentials = async (event) => {
    let sent
    try {
      sent = await handleCredentialsSubmit(event, captchaToken)
    } finally {
      if (isCaptchaEnabled && sent !== false) resetCaptcha()
    }
  }
  const submitPasswordReset = async (event) => {
    let sent
    try {
      sent = await handlePasswordResetSubmit(event, captchaToken)
    } finally {
      if (isCaptchaEnabled && sent !== false) resetCaptcha()
    }
  }
  const resendLoginOtp = async () => {
    try {
      await handleResendOtp(captchaToken)
    } finally {
      if (isCaptchaEnabled) resetCaptcha()
    }
  }
  const resendConfirmation = async () => {
    try {
      await handleResendConfirmation(captchaToken)
    } finally {
      if (isCaptchaEnabled) resetCaptcha()
    }
  }

  const closeLogin = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }

    window.setTimeout(() => {
      window.scrollTo(0, 0)
      navigate('/public', { replace: true })
    }, KEYBOARD_CLOSE_DELAY_MS)
  }

  return (
    <main
      className={`login-button-anchor phone-app-shell login-page scrollbar-hidden relative min-h-[100dvh] overflow-y-auto bg-white px-4 dark:bg-[#121212] ${step === 'credentials' ? 'login-landscape-credentials' : ''} ${step === 'forgot' ? 'login-landscape-forgot' : ''}`}
      onDragStart={(event) => event.preventDefault()}
      style={{ '--login-button-offset': isCaptchaEnabled ? '205px' : '120px', WebkitTapHighlightColor: 'transparent' }}
    >
      <button
        type="button"
        onClick={isStandaloneStep ? handleBack : closeLogin}
        className="fixed left-[14px] z-10 flex h-11 w-11 items-center justify-center text-[#374151] dark:text-[#c7c7cc]"
        style={{ top: 'calc(env(safe-area-inset-top) + 6px)' }}
        aria-label={isStandaloneStep ? t('로그인으로 돌아가기') : t('로그인 닫기')}
      >
        <CaretLeft size={24} weight="bold" />
      </button>
      {(step === 'credentials' || step === 'forgot') && <GlassSettings plain />}

      <div
        className="login-content-shell mx-auto flex min-h-[100dvh] w-full max-w-sm items-center px-2 pt-8 pb-16"
      >
        <div
          className="login-content-panel w-full"
          style={{
            transform: step === 'credentials' ? 'translateY(-28px)' : undefined,
          }}
        >
          {!isStandaloneStep && (
            <div className="login-brand">
              <div className="login-brand-logo mb-3 flex justify-center">
                <img
                  src="/UvA-IN-logo-transparent.png"
                  alt="UvA-IN Logo"
                  draggable={false}
                  className="h-24 w-24 object-contain"
                />
              </div>

              <div className="login-brand-copy mb-8 text-center">
                <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">UvA-IN</h1>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  {t('네덜란드 유학생을 위한 커뮤니티')}
                </p>
              </div>
            </div>
          )}

          {step === 'credentials' && (
            <form noValidate onSubmit={submitCredentials} className="login-credentials-form space-y-3">
              <div className="login-credential-fields space-y-3">
                <LoginField boxRef={fieldErrorRef} label={t('이메일')} invalid={Boolean(fieldError)}>
                  <input
                    type="email"
                    value={email}
                    aria-invalid={Boolean(fieldError)}
                    onChange={(e) => { setEmail(e.target.value); clearFieldError() }}
                    className={inputClass}
                    placeholder=""
                    autoComplete="email"
                    required
                  />
                </LoginField>

                <div ref={passwordFieldRef} className="relative">
                  <LoginField label={t('비밀번호')} invalid={Boolean(passwordError)}>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value)
                        clearPasswordError()
                      }}
                      className={`${inputClass} pr-9`}
                      placeholder=""
                      autoComplete="current-password"
                      required
                    />
                  </LoginField>
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? t('비밀번호 숨기기') : t('비밀번호 표시')}
                    className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-gray-500 dark:text-gray-400"
                  >
                    {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="login-credential-actions space-y-3">
                <div className="login-forgot-password flex w-full justify-end">
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-xs font-medium text-gray-400 hover:text-orange-500 dark:text-gray-500 dark:hover:text-orange-400"
                  >
                    {t('비밀번호를 잊으셨나요?')}
                  </button>
                </div>

                <CaptchaChallenge onVerify={setCaptchaToken} resetKey={captchaResetKey} />

                {/* Just above the button and out of the layout flow, so a message moves nothing. */}
                <div className="form-message-slot mt-5">
                  {(fieldError || passwordError) && <p role="alert" className="form-error-text">{t(fieldError || passwordError)}</p>}
                </div>

                <button
                  type="submit"
                  disabled={loading || (isCaptchaEnabled && !captchaToken)}
                  className="login-credentials-submit mt-5 w-full rounded-full bg-orange-500 py-3 font-semibold text-white transition-colors hover:bg-orange-600 disabled:opacity-50"
                >
                  {loading ? t('확인 중…') : t('로그인')}
                </button>

                <p className="login-signup-prompt pt-2 text-center text-xs text-gray-400 dark:text-gray-500">
                  {t('계정이 없으신가요?')}{'\u00a0'}
                  <button
                    type="button"
                    onClick={() => navigate('/register')}
                    className="font-medium text-orange-500 hover:underline"
                  >
                    {t('회원가입')}
                  </button>
                </p>
              </div>
            </form>
          )}

          {step === 'forgot' && (
            // Portrait: same grid as the login screen (index.css), so the email box
            // sits where the 이메일 + 비밀번호 boxes are centred and the buttons where
            // 로그인 and 회원가입 are. Messages sit under the box without moving anything.
            <form noValidate onSubmit={submitPasswordReset} className="login-forgot-form relative -translate-y-[56px] space-y-4">
              <div className="login-forgot-info">
                <div className="login-forgot-heading mb-8 min-h-[176px] pt-[54px] text-left">
                  <h2 className="text-2xl font-semibold text-gray-900 dark:text-white">{t('비밀번호 재설정')}</h2>
                  <p className="mt-3 break-keep text-sm leading-relaxed text-gray-500 dark:text-gray-400">
                    {t('가입하신 이메일을 입력하시면 새 비밀번호를 설정할 수 있는 링크를 보내드립니다.')}
                  </p>
                </div>

                <div className="login-forgot-email relative">
                  <LoginField boxRef={fieldErrorRef} label={t('이메일')} invalid={Boolean(fieldError)} valid={!fieldError && resetSuccess}>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => { setEmail(e.target.value); clearFieldError() }}
                      className={inputClass}
                      placeholder=""
                      autoComplete="email"
                      required
                    />
                  </LoginField>
                  {fieldError ? (
                    <p role="alert" className="form-error-text login-forgot-message">{t(fieldError)}</p>
                  ) : resetSuccess ? (
                    <p role="status" className="field-success-text login-forgot-message">
                      {t('비밀번호 재설정 링크를 이메일로 보냈습니다.')}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="login-forgot-actions space-y-3">
                <div className="login-forgot-spacer h-4" aria-hidden="true" />

                <div className="login-forgot-captcha">
                  <CaptchaChallenge onVerify={setCaptchaToken} resetKey={captchaResetKey} />
                </div>

                <button
                  type="submit"
                  disabled={loading || (isCaptchaEnabled && !captchaToken)}
                  className="login-forgot-submit mt-5 w-full rounded-full bg-orange-500 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-orange-600 disabled:opacity-50"
                >
                  {loading ? t('전송 중…') : t('재설정 링크 보내기')}
                </button>

                <button
                  type="button"
                  onClick={handleBack}
                  className="login-forgot-back block w-full pt-2 text-center text-xs text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300"
                >
                  {t('로그인으로 돌아가기')}
                </button>
              </div>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={handleOtpSubmit} className="space-y-4">
              <div className="mb-8 min-h-[176px] pt-[54px] text-left">
                <h2 className="text-2xl font-semibold text-gray-900 dark:text-white">{t('이메일 인증 코드')}</h2>
                <p className="mt-3 text-sm leading-relaxed text-gray-500 dark:text-gray-400">
                  {tNodes('{email}로{br}6자리 인증 코드를 보냈습니다.', {
                    email: <span className="font-medium text-gray-900 dark:text-white">{email}</span>,
                    br: <br />,
                  })}
                </p>
              </div>

              <LoginField boxRef={fieldErrorRef} label={t('인증 코드')} invalid={Boolean(fieldError)}>
                <input
                  ref={otpInputRef}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => { setOtp(e.target.value.replace(/\D/g, '')); clearFieldError() }}
                  className={`${inputClass} text-center font-mono text-base tracking-[0.35em]`}
                  placeholder=""
                  autoComplete="one-time-code"
                  autoFocus
                  required
                />
              </LoginField>

              <CaptchaChallenge onVerify={setCaptchaToken} resetKey={captchaResetKey} />

              {/* Just above the button and out of the layout flow, so a message moves nothing. */}
              <div className="form-message-slot mt-9 text-center">
                {fieldError && <p role="alert" className="form-error-text">{t(fieldError)}</p>}
                {!fieldError && resendSuccess && <p role="status" className="text-green-700 dark:text-green-500">{t('인증 코드를 다시 보냈습니다.')}</p>}
              </div>

              <button
                type="submit"
                disabled={loading || !otpSent || otp.length !== 6}
                className="mt-9 w-full rounded-full bg-orange-500 py-3 font-semibold text-white transition-colors hover:bg-orange-600 disabled:opacity-50"
              >
                {t('인증 완료하기')}
              </button>

              <button
                type="button"
                onClick={resendLoginOtp}
                disabled={!otpSent || loading || (isCaptchaEnabled && !captchaToken)}
                aria-hidden={!otpSent}
                tabIndex={otpSent ? 0 : -1}
                className={`w-full pt-1 text-center text-xs font-medium text-orange-500 hover:underline transition-opacity duration-300 ease-in-out ${otpSent ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'}`}
              >
                {t('코드 다시 보내기')}
              </button>
            </form>
          )}

          {step === 'unconfirmed' && (
            <div className="space-y-4 text-center">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">{t('이메일 확인이 필요합니다')}</h2>
              <p className="text-sm leading-relaxed text-gray-500 dark:text-gray-400">
                {tNodes('{email}로 보낸{br}인증 링크를 열고 다시 로그인해 주세요.', {
                  email: <span className="font-medium text-gray-900 dark:text-white">{email}</span>,
                  br: <br />,
                })}
              </p>

              <CaptchaChallenge onVerify={setCaptchaToken} resetKey={captchaResetKey} />

              {/* Just above the button and out of the layout flow, so a message moves nothing. */}
              <div className="form-message-slot mt-9">
                {resendSuccess && <p role="status" className="text-green-700 dark:text-green-500">{t('인증 이메일을 다시 보냈습니다.')}</p>}
              </div>

              <button
                type="button"
                onClick={resendConfirmation}
                disabled={loading || (isCaptchaEnabled && !captchaToken)}
                className="mt-9 w-full rounded-full bg-orange-500 py-3 font-semibold text-white transition-colors hover:bg-orange-600 disabled:opacity-50"
              >
                {loading ? t('전송 중…') : t('인증 이메일 다시 보내기')}
              </button>

              <button
                type="button"
                onClick={handleBack}
                className="w-full pt-1 text-xs text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300"
              >
                {t('뒤로')}
              </button>
            </div>
          )}
        </div>
      </div>
      {step === 'credentials' && (
        <button
          type="button"
          onClick={() => navigate(`/legal?lang=${getLanguage()}`)}
          className="login-legal-link fixed inset-x-4 z-20 mx-auto max-w-sm text-center text-[11px] font-medium text-gray-400 underline underline-offset-2 dark:text-gray-500"
          style={{ bottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}
        >
          {t('이용약관 · 개인정보 처리방침 · 커뮤니티 가이드라인')}
        </button>
      )}
    </main>
  )
}

function LoginField({ boxRef, label, children, invalid = false, valid = false }) {
  const stateClass = invalid ? `${INVALID_FIELD_CLASS} ` : valid ? `${VALID_FIELD_CLASS} ` : ''
  return (
    <label ref={boxRef} className={`${stateClass}flex h-[54px] cursor-text flex-col justify-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-2 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600 dark:border-[#2c2c2e] dark:bg-[#111111]`}>
      <span className="text-xs font-normal leading-none text-gray-500 dark:text-gray-400">{label}</span>
      {children}
    </label>
  )
}

const inputClass =
  'w-full border-none bg-white p-0 text-sm text-gray-900 outline-none placeholder:text-transparent focus:outline-none dark:bg-[#111111] dark:text-white'
