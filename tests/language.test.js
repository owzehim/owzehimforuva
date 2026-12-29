// The app language: English for every member screen, Korean for members who had
// the app before the language option.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { parseSync } from 'vite'
import { ENGLISH } from '../src/i18n/en.js'

const store = new Map()
globalThis.window = {
  localStorage: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) },
  location: { pathname: '/public', search: '' },
  navigator: { language: 'ko-KR' },
}
globalThis.document = { documentElement: { lang: 'ko' } }
const { chooseLanguage, getLanguage, setLanguage, t } = await import('../src/lib/language.js')
const { confirmationRedirectUrl } = await import('../src/domain/auth/emailConfirmationReturn.js')

const KOREAN = /[가-힣]/
// Stays Korean: the admin panel, and screens that hold both languages themselves.
const NOT_TRANSLATED = /\/admin\/|AdminPage|AdminBadge|ScrapBoardEditor|StampCardEditPanel|StampCardMemberPanel|iconKeywords|reportNotice|legal|RegistrationPage|LegalPage|LegalConsentPage|ThirdPartyLicensesPage|ContentReportPage|LanguageToggle|LanguageButton|i18n\//
const KOREAN_ONLY = new Set([
  '관리자 패널',
  '낙서장 + 멤버 평가',
  '이미 스탬프 기록이 있는 카드의 총 칸 수는 바꿀 수 없습니다. 기록을 초기화한 뒤 다시 시도해 주세요.',
  '스탬프 기록 초기화에 실패했습니다.',
  '스탬프 추가에 실패했습니다.',
  // Compared with, never shown.
  '비밀번호 확인이 만료되었습니다',
  '서버 오류가 발생했습니다.',
  // CaptchaChallenge has its own English for this one.
  '자동 확인을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.',
])

const files = readdirSync('src', { recursive: true })
  .map((name) => `src/${name.replaceAll('\\', '/')}`)
  .filter((name) => /\.jsx?$/.test(name) && !NOT_TRANSLATED.test(name))

function visit(node, inFunction, onNode) {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    node.forEach((child) => visit(child, inFunction, onNode))
    return
  }
  if (node.type) onNode(node, inFunction)
  const inside = inFunction || /Function/.test(node.type || '')
  for (const [key, child] of Object.entries(node)) {
    if (key !== 'key' || node.type !== 'Property') visit(child, inside, onNode)
  }
}

test('every Korean text on a member screen has English and goes through t()', () => {
  const problems = []
  for (const file of files) {
    visit(parseSync(file, readFileSync(file, 'utf8')).program, false, (node, inFunction) => {
      if (node.type === 'Literal' && typeof node.value === 'string' && KOREAN.test(node.value)
        && !Object.hasOwn(ENGLISH, node.value) && !KOREAN_ONLY.has(node.value)) problems.push(`${file}: no English for "${node.value}"`)
      if (node.type === 'JSXText' && KOREAN.test(node.value)) problems.push(`${file}: not in t(): "${node.value.trim()}"`)
      if (node.type === 'TemplateLiteral' && node.quasis.some((part) => KOREAN.test(part.value.cooked))) {
        problems.push(`${file}: use t() with {values}: ${node.quasis[0].value.cooked}`)
      }
      // Would keep the language the app started in.
      if (!inFunction && node.type === 'CallExpression' && ['t', 'tNodes'].includes(node.callee.name)) problems.push(`${file}: t() outside a function`)
    })
  }
  assert.deepEqual(problems, [])
})

test('English texts fill in the same values and contain no Korean', () => {
  const values = (text) => [...text.matchAll(/\{\w+\}/g)].map(([name]) => name).sort().join()
  for (const [korean, english] of Object.entries(ENGLISH)) {
    for (const text of typeof english === 'string' ? [english] : [english.one, english.other]) {
      assert.doesNotMatch(text, KOREAN, korean)
      if (typeof english === 'string' || values(text)) assert.equal(values(text), values(korean), korean)
    }
  }
})

test('new visitors start in English and earlier members stay in Korean', () => {
  assert.deepEqual(chooseLanguage({ browserLanguage: 'ko-KR' }), { language: 'en', keep: true })
  assert.deepEqual(chooseLanguage({ storageKeys: ['sb-abc-auth-token'] }), { language: 'ko', keep: true })
  assert.deepEqual(chooseLanguage({ storageKeys: ['uvain_theme'] }), { language: 'ko', keep: true })
  assert.deepEqual(chooseLanguage({ stored: 'en', storageKeys: ['sb-abc-auth-token'] }), { language: 'en', keep: false })
})

test('e-mail links open in the language of the app that sent them', () => {
  const path = '/email-confirmed'
  assert.equal(chooseLanguage({ path, linkLanguage: 'en', stored: 'ko' }).language, 'en')
  assert.equal(chooseLanguage({ path, linkLanguage: 'xx', browserLanguage: 'ko-KR' }).language, 'ko')
  // A guess made there must not become the choice for the app itself.
  assert.equal(chooseLanguage({ path, browserLanguage: 'de' }).keep, false)
  assert.equal(new URL(confirmationRedirectUrl('token', 'https://app.uva-in.nl', 'en')).searchParams.get('lang'), 'en')
})

test('t() follows the chosen language', () => {
  assert.equal(getLanguage(), 'en')
  assert.equal(t('사진 {n}', { n: 2 }), 'Photo 2')
  assert.equal(t('남은 스탬프 {n}개', { n: 1 }), '1 stamp left')
  assert.equal(t('남은 스탬프 {n}개', { n: 3 }), '3 stamps left')
  assert.equal(t('회원이 쓴 글'), '회원이 쓴 글')
  assert.equal(t(undefined), undefined)
  setLanguage('ko')
  assert.equal(t('사진 {n}', { n: 2 }), '사진 2')
  assert.equal(store.get('uvain_language'), 'ko')
  assert.equal(document.documentElement.lang, 'ko')
})
