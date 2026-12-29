// src/domain/auth/authRules.js
//
// Pure business rules for authentication.
// ✅ Copy as-is to React Native — zero React/web dependencies.

/** Only the designated test account skips email OTP. */
const OTP_EXEMPT_EMAILS = [
  'test@uvain.nl',
]

/**
 * Returns true if this email should skip the OTP verification step.
 * Case-insensitive.
 *
 * @param {string} email
 * @returns {boolean}
 */
export function isOtpExempt(email) {
  return OTP_EXEMPT_EMAILS.includes(email.trim().toLowerCase())
}

/** Read claims from a signed access token. */
function getAccessTokenClaims(accessToken) {
  try {
    const payload = accessToken?.split('.')[1]
    if (!payload) return null
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
    return JSON.parse(atob(padded))
  } catch {
    return null
  }
}

export function getSessionId(accessToken) {
  const sessionId = getAccessTokenClaims(accessToken)?.session_id
  return typeof sessionId === 'string' && sessionId ? sessionId : null
}

/** UI routing hint only. RLS and Edge Functions enforce this signed server claim. */
export function hasAppAccessClaim(accessToken) {
  return getAccessTokenClaims(accessToken)?.app_access === true
}
/**
 * Validates a 6-digit OTP string entered by the user.
 * Returns an error string, or '' if valid.
 *
 * @param {string} otp
 * @returns {string}
 */
export function validateOtpInput(otp) {
  if (!otp || otp.trim().length === 0) return '인증 코드를 입력해 주세요.'
  if (!/^\d{6}$/.test(otp.trim())) return '인증 코드 6자리를 입력해 주세요.'
  return ''
}

const TOO_MANY_ATTEMPTS = '시도 횟수가 많습니다. 잠시 후 다시 시도해 주세요.'
const GENERIC_AUTH_ERROR = '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.'

/** True when a message is already written for the user. */
export function hasKorean(message) {
  return /[가-힣]/.test(String(message || ''))
}

/**
 * Maps Supabase auth error messages to user-friendly strings.
 *
 * @param {string} supabaseMessage
 * @returns {string}
 */
export function mapAuthError(supabaseMessage) {
  if (!supabaseMessage) return GENERIC_AUTH_ERROR

  const msg = supabaseMessage.toLowerCase()

  if (msg.includes('invalid login credentials') || msg.includes('invalid_credentials'))
    return '이메일 주소 또는 비밀번호를 다시 확인해 주세요.'
  if (msg.includes('email not confirmed'))
    return 'EMAIL_NOT_CONFIRMED'   // special sentinel — UI handles this case
  // Supabase sends one message for both a wrong and an expired code.
  if (['token has expired', 'otp expired', 'invalid otp', 'token is invalid'].some((part) => msg.includes(part)))
    return '인증 코드가 맞지 않거나 만료되었습니다. 다시 확인하거나 새 코드를 받아 주세요.'
  if (['too many requests', 'too many attempts', 'rate limit', 'for security purposes'].some((part) => msg.includes(part)))
    return TOO_MANY_ATTEMPTS
  if (['failed to fetch', 'load failed', 'networkerror', 'network request failed', 'failed to send a request'].some((part) => msg.includes(part)))
    return '인터넷 연결을 확인한 뒤 다시 시도해 주세요.'

  // Our own messages are already in Korean; anything else is a raw server error.
  return hasKorean(supabaseMessage) ? supabaseMessage : GENERIC_AUTH_ERROR
}

/** Like mapAuthError, for screens without a separate "email not confirmed" step. */
export function koreanAuthError(message) {
  const mapped = mapAuthError(message)
  return mapped === 'EMAIL_NOT_CONFIRMED' ? GENERIC_AUTH_ERROR : mapped
}

/**
 * The same for the English sign-up form: only sentences written for the user
 * pass; raw server text becomes the form's own fallback.
 */
export function englishAuthError(message, fallback) {
  const text = String(message || '')
  if (/^(Too many attempts|Email changes are temporarily unavailable|Unable to change the email address)/.test(text)) return text
  return mapAuthError(text) === TOO_MANY_ATTEMPTS ? 'Too many attempts. Please wait before trying again.' : fallback
}

/** Supabase Auth refuses a new password equal to the current one (error_code same_password). */
export function isSamePasswordError(message) {
  const msg = String(message || '').toLowerCase()
  return msg.includes('same_password') || msg.includes('different from the old password')
}

export const SAME_PASSWORD_MESSAGE = '새 비밀번호는 현재 비밀번호와 다르게 설정해 주세요.'
