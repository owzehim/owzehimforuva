import { useSyncExternalStore } from 'react'
import { ENGLISH } from '../i18n/en.js'

// The app language, kept on this device: 'ko' or 'en'.
//
// Texts are written in Korean in the code and shown through t(), which looks
// up the English in src/i18n/en.js. Messages made outside the screens (api/,
// domain/, Edge Functions) stay Korean there, because the code also compares
// them; the toast, dialog and field-error components translate them on screen.

const STORAGE_KEY = 'uvain_language'
const LANGUAGES = ['ko', 'en']
// Opened from an e-mail or website, often in another browser than the app.
const OUTSIDE_LINK_PATHS = ['/email-confirmed', '/reset-password', '/report-content']
// Left on a device by the Korean-only versions of the app.
const EARLIER_USE = /^(sb-.+-auth-token|uvain_theme|uvain:spot-card-button-anchor)$/

const known = (language) => (LANGUAGES.includes(language) ? language : null)

/** Which language to start in, and whether to keep it for the next visit. */
export function chooseLanguage({ stored, path = '/', linkLanguage, browserLanguage = '', storageKeys = [] }) {
  if (OUTSIDE_LINK_PATHS.includes(path)) {
    const fallback = browserLanguage.toLowerCase().startsWith('ko') ? 'ko' : 'en'
    return { language: known(linkLanguage) || known(stored) || fallback, keep: false }
  }
  if (known(stored)) return { language: stored, keep: false }
  // Members from before the language option keep Korean; new visitors start in English.
  return { language: storageKeys.some((key) => EARLIER_USE.test(key)) ? 'ko' : 'en', keep: true }
}

function store(language) {
  try {
    window.localStorage.setItem(STORAGE_KEY, language)
  } catch {
    // Storage is blocked: the choice lasts until the app closes.
  }
}

function startLanguage() {
  if (typeof window === 'undefined') return 'ko'
  let stored = null
  let storageKeys = []
  try {
    stored = window.localStorage.getItem(STORAGE_KEY)
    storageKeys = Object.keys(window.localStorage)
  } catch {
    // Storage is blocked: treated as a first visit.
  }
  const { language, keep } = chooseLanguage({
    stored,
    storageKeys,
    path: window.location.pathname,
    linkLanguage: new URLSearchParams(window.location.search).get('lang'),
    browserLanguage: window.navigator.language || '',
  })
  if (keep) store(language)
  document.documentElement.lang = language
  return language
}

let current = startLanguage()
const listeners = new Set()

export function getLanguage() {
  return current
}

export function setLanguage(language) {
  if (!known(language) || language === current) return
  current = language
  store(language)
  document.documentElement.lang = language
  listeners.forEach((listener) => listener())
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** App uses this, so every open screen is drawn again when the language changes. */
export function useLanguage() {
  return useSyncExternalStore(subscribe, getLanguage, getLanguage)
}

// Keeps "UvA-IN" and "Check-IN" on one line: no line break at the hyphen.
const keepTogether = (text) => text.replace(/\b(UvA|Check)-IN/g, '$1\u2060-\u2060IN')

/** The text in the app language, before its {values} are filled in. */
export function translate(text, values) {
  if (current !== 'en' || !Object.hasOwn(ENGLISH, text)) return text
  const english = ENGLISH[text]
  return keepTogether(typeof english === 'string' ? english : english[values?.n === 1 ? 'one' : 'other'])
}

/** t('사진 {n}', { n: 2 }) → "사진 2" or "Photo 2". Unknown texts come back unchanged. */
export function t(text, values) {
  if (typeof text !== 'string') return text
  const template = translate(text, values)
  return values ? template.replace(/\{(\w+)\}/g, (match, name) => (name in values ? String(values[name]) : match)) : template
}
