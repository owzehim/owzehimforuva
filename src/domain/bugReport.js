// Bug reports (Settings > 버그 신고, admin tab 버그 신고). The keys and limits
// match the checks in supabase/migrations/20261228120000_bug_reports.sql.

export const BUG_REPORT_AREAS = [
  { key: 'map', label: '지도' },
  { key: 'checkin', label: 'QR 체크인' },
  { key: 'stamps', label: '스탬프·리워드' },
  { key: 'account', label: '로그인·계정' },
  { key: 'other', label: '기타' },
]

export const BUG_REPORT_MIN_LENGTH = 10
export const BUG_REPORT_MAX_LENGTH = 2000

/** Postgres counts characters (code points), not UTF-16 units like .length. */
export function isBugReportLongEnough(description) {
  return [...description.trim()].length >= BUG_REPORT_MIN_LENGTH
}

export function bugReportAreaLabel(key) {
  return BUG_REPORT_AREAS.find((area) => area.key === key)?.label || key
}

function systemName(userAgent) {
  const ios = userAgent.match(/(iPhone|iPad|iPod).*? OS (\d+(?:_\d+)*)/)
  if (ios) return `${ios[1]} iOS ${ios[2].replaceAll('_', '.')}`
  const android = userAgent.match(/Android (\d+(?:\.\d+)*)/)
  if (android) return `Android ${android[1]}`
  if (userAgent.includes('Android')) return 'Android'
  if (userAgent.includes('Windows')) return 'Windows'
  if (userAgent.includes('Mac OS X')) return 'macOS'
  if (userAgent.includes('Linux')) return 'Linux'
  return ''
}

// Order matters: most browsers also mention Chrome and Safari.
const BROWSERS = [
  ['Samsung Internet', /SamsungBrowser\/(\d+)/],
  ['Edge', /Edg(?:A|iOS)?\/(\d+)/],
  ['Opera', /OPR\/(\d+)/],
  ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
  ['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
  ['Safari', /Version\/(\d+(?:\.\d+)?).*Safari/],
]

/**
 * Device and browser type for a bug report, for example
 * "iPhone iOS 18.1 · Safari 18.1 · PWA". Only the type: the full user agent
 * string is not sent.
 */
export function describeDevice(userAgent, { standalone = false } = {}) {
  const ua = typeof userAgent === 'string' ? userAgent : ''
  const browser = BROWSERS.map(([name, pattern]) => [name, ua.match(pattern)?.[1]]).find(([, version]) => version)
  return [systemName(ua), browser?.join(' '), standalone ? 'PWA' : ''].filter(Boolean).join(' · ')
}
