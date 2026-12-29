import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CaretLeft, Eye, EyeSlash } from '@phosphor-icons/react'
import { updatePassword } from '../api/authRepository'
import CaptchaChallenge from '../components/CaptchaChallenge'
import { isCaptchaEnabled } from '../lib/captcha'
import { shakeElement, INVALID_FIELD_CLASS } from '../lib/fieldShake'
import { useErrorToast } from '../hooks/useErrorToast'
import { hasKorean, isSamePasswordError, SAME_PASSWORD_MESSAGE } from '../domain/auth/authRules'
import { t } from '../lib/language'

// updatePassword (authRepository) throws this when the current password is wrong.
const WRONG_CURRENT_PASSWORD = '현재 비밀번호가 올바르지 않습니다.'

const copy = {
  back: '\uC124\uC815\uC73C\uB85C \uB3CC\uC544\uAC00\uAE30',
  title: '\uBE44\uBC00\uBC88\uD638 \uBC14\uAFB8\uAE30',
  description: '\uD604\uC7AC \uBE44\uBC00\uBC88\uD638\uC640 \uC0C8 \uBE44\uBC00\uBC88\uD638\uB97C \uC785\uB825\uD574\uC8FC\uC138\uC694.',
  newPassword: '\uC0C8 \uBE44\uBC00\uBC88\uD638',
  currentPassword: '\uD604\uC7AC \uBE44\uBC00\uBC88\uD638',
  confirmPassword: '\uC0C8 \uBE44\uBC00\uBC88\uD638 \uD655\uC778',
  tooShort: '\uBE44\uBC00\uBC88\uD638\uB294 \uCD5C\uC18C 8\uC790 \uC774\uC0C1\uC774\uC5B4\uC57C \uD569\uB2C8\uB2E4.',
  mismatch: '\uBE44\uBC00\uBC88\uD638\uAC00 \uC77C\uCE58\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.',
  success: '\uBE44\uBC00\uBC88\uD638\uAC00 \uBCC0\uACBD\uB418\uC5C8\uC2B5\uB2C8\uB2E4.',
  error: '\uBE44\uBC00\uBC88\uD638 \uBCC0\uACBD \uC911 \uC624\uB958\uAC00 \uBC1C\uC0DD\uD588\uC2B5\uB2C8\uB2E4.',
  changing: '\uBCC0\uACBD \uC911…',
  submit: '\uBCC0\uACBD \uC644\uB8CC',
}

export default function ChangePasswordPage() {
  const navigate = useNavigate()
  const [newPassword, setNewPassword] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const setError = useErrorToast()
  const [success, setSuccess] = useState('')
  const [captchaToken, setCaptchaToken] = useState('')
  const [captchaResetKey, setCaptchaResetKey] = useState(0)
  // Wrong current password, same-as-old and mismatch turn their box red and
  // shake it; those messages use the line under the button, so nothing moves.
  const [fieldError, setFieldError] = useState({ field: '', text: '', key: 0 })
  const currentFieldRef = useRef(null)
  const newFieldRef = useRef(null)
  const confirmFieldRef = useRef(null)
  const showFieldError = (field, text) => setFieldError((state) => ({ field, text, key: state.key + 1 }))
  const clearFieldError = (...fields) => setFieldError((state) => (
    fields.includes(state.field) ? { field: '', text: '', key: state.key } : state
  ))
  const shakeTarget = fieldError.field
  useEffect(() => {
    if (shakeTarget === 'current') shakeElement(currentFieldRef.current)
    if (shakeTarget === 'new') shakeElement(newFieldRef.current)
    if (shakeTarget === 'confirm') shakeElement(confirmFieldRef.current)
  }, [shakeTarget, fieldError.key])
  const resetCaptcha = () => {
    setCaptchaToken('')
    setCaptchaResetKey((key) => key + 1)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    clearFieldError('current', 'new', 'confirm')

    if (newPassword.length < 8) {
      showFieldError('new', copy.tooShort)
      return
    }
    if (newPassword !== confirmPassword) {
      showFieldError('confirm', copy.mismatch)
      return
    }

    setLoading(true)
    try {
      await updatePassword(newPassword, currentPassword, captchaToken)
      setSuccess(copy.success)
      setNewPassword('')
      setCurrentPassword('')
      setConfirmPassword('')
    } catch (err) {
      if (err?.message === WRONG_CURRENT_PASSWORD) showFieldError('current', WRONG_CURRENT_PASSWORD)
      else if (isSamePasswordError(err?.message)) showFieldError('new', SAME_PASSWORD_MESSAGE)
      else setError(hasKorean(err?.message) ? err.message : copy.error)
    } finally {
      setLoading(false)
      if (isCaptchaEnabled) resetCaptcha()
    }
  }

  return (
    <main className="phone-app-shell settings-password-page scrollbar-hidden relative min-h-[100dvh] overflow-y-auto bg-white px-4 dark:bg-[#121212]">
      <button
        type="button"
        onClick={() => navigate('/settings')}
        className="settings-password-back fixed left-[14px] z-10 flex h-11 w-11 items-center justify-center text-[#374151] dark:text-[#c7c7cc]"
        style={{ top: 'calc(env(safe-area-inset-top) + 6px)' }}
        aria-label={t(copy.back)}
      >
        <CaretLeft size={24} weight="bold" />
      </button>

      <div className="settings-password-content mx-auto flex min-h-[100dvh] w-full max-w-sm items-center px-2 py-8">
        <form onSubmit={handleSubmit} className="settings-password-form w-full -translate-y-[56px] space-y-4">
          <div className="settings-password-heading mb-8 min-h-[176px] pt-[54px] text-left">
            <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">{t(copy.title)}</h1>
            <p className="mt-3 text-sm leading-relaxed text-gray-500 dark:text-gray-400">{t(copy.description)}</p>
          </div>

          <div className="settings-password-fields relative -translate-y-9 space-y-4">
            <PasswordField
              label={t(copy.currentPassword)}
              value={currentPassword}
              onChange={(value) => { setCurrentPassword(value); clearFieldError('current') }}
              autoComplete="current-password"
              fieldRef={currentFieldRef}
              error={fieldError.field === 'current' ? fieldError.text : ''}
            />
            <PasswordField
              label={t(copy.newPassword)}
              value={newPassword}
              onChange={(value) => { setNewPassword(value); clearFieldError('new', 'confirm') }}
              fieldRef={newFieldRef}
              error={fieldError.field === 'new' ? fieldError.text : ''}
            />
            <PasswordField
              label={t(copy.confirmPassword)}
              value={confirmPassword}
              onChange={(value) => { setConfirmPassword(value); clearFieldError('confirm') }}
              fieldRef={confirmFieldRef}
              error={fieldError.field === 'confirm' ? fieldError.text : ''}
            />

            <div className="settings-password-captcha empty:hidden">
              <CaptchaChallenge onVerify={setCaptchaToken} resetKey={captchaResetKey} />
            </div>

            <button
              type="submit"
              disabled={loading || (isCaptchaEnabled && !captchaToken)}
              className="settings-password-submit mt-5 w-full rounded-full bg-orange-500 py-3 text-sm font-semibold text-white transition-colors hover:bg-orange-600 disabled:opacity-50"
            >
              {loading ? t(copy.changing) : t(copy.submit)}
            </button>

            {/* Below the button and out of the layout flow, so a message never moves the button.
                Always rendered (empty when there is nothing to say) so the spacing stays the same. */}
            <p
              aria-live="polite"
              className={`settings-password-message absolute left-0 right-0 top-full !mt-3 break-keep text-center text-xs ${success ? 'text-green-700 dark:text-green-500' : 'form-error-text'}`}
            >
              {t(success || fieldError.text)}
            </p>
          </div>
        </form>
      </div>
    </main>
  )
}

function PasswordField({ label, value, onChange, autoComplete = 'new-password', fieldRef, error = '' }) {
  const [visible, setVisible] = useState(false)
  const isSecret = autoComplete !== 'one-time-code'

  return (
    <div>
    <div ref={fieldRef} className={`${error ? `${INVALID_FIELD_CLASS} ` : ''}flex h-[54px] items-center rounded-lg border border-gray-300 bg-white px-3 py-2 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600 dark:border-[#2c2c2e] dark:bg-[#111111]`}>
      <label className="flex min-w-0 flex-1 cursor-text flex-col justify-center gap-1">
        <span className="text-xs font-normal leading-none text-gray-500 dark:text-gray-400">{label}</span>
        <input
          type={isSecret && !visible ? 'password' : 'text'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="w-full border-none bg-white p-0 pr-2 text-sm text-gray-900 outline-none placeholder:text-transparent focus:outline-none dark:bg-[#111111] dark:text-white"
          autoComplete={autoComplete}
          required
        />
      </label>
      {isSecret && (
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? t('비밀번호 숨기기') : t('비밀번호 표시')}
          className="ml-2 flex h-8 w-8 flex-shrink-0 items-center justify-center text-gray-500 dark:text-gray-400"
        >
          {visible ? <EyeSlash size={18} /> : <Eye size={18} />}
        </button>
      )}
    </div>
    </div>
  )
}
