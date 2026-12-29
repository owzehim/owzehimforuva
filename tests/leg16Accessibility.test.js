// LEG-16 / LEG-13: approved wording and behaviour (maintainer, 2026-12-26).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(path, 'utf8')

test('the public carousel has no pause button and does not move with reduced motion', () => {
  const page = read('src/pages/PublicPage.jsx')
  assert.doesNotMatch(page, /자동 넘김/)
  assert.match(page, /prefers-reduced-motion: reduce/)
  assert.equal(page.match(/if \(autoPlayStopped\) return undefined/g)?.length, 2, 'slides and photos both stop')
  assert.match(page, /aria-label=\{t\('\{n\}번째 소개 화면', \{ n: index \+ 1 \}\)\}/)
})

test('place photos are described with the place name', () => {
  const card = read('src/components/SpotCard.jsx')
  assert.match(card, /alt=\{t\('\{placeName\} 사진 \{n\}', \{ placeName, n: imgIndex \+ 1 \}\)\}/)
  assert.match(card, /alt=\{t\('\{placeName\} 사진 \{n\}', \{ placeName, n: index \+ 1 \}\)\}/)
  assert.equal(card.match(/placeName=\{selected\.name\}/g)?.length, 5)
  assert.match(read('src/components/scrap/ScrapBoardViewer.jsx'), /t\('\{placeName\} 낙서장 사진', \{ placeName \}\)/)
})

test('pages with a language switch announce the language', () => {
  assert.match(read('src/pages/LegalPage.jsx'), /useDocumentLanguage\(language\)/)
  // These two change the language of the whole app, which announces it itself.
  for (const page of ['LegalConsentPage', 'RegistrationPage']) {
    assert.match(read(`src/pages/${page}.jsx`), /const language = useLanguage\(\)/)
  }
  assert.match(read('src/lib/language.js'), /store\(language\)\s+document\.documentElement\.lang = language/)
})

test('login, sign-up and terms screens share the settings button', () => {
  assert.match(read('src/pages/LoginPage.jsx'), /step === 'credentials' \|\| step === 'forgot'\) && <GlassSettings plain \/>/)
  assert.equal(read('src/pages/RegistrationPage.jsx').match(/<GlassSettings plain \/>/g)?.length, 3)
  assert.match(read('src/pages/LegalConsentPage.jsx'), /<GlassSettings plain \/>/)
  assert.match(read('src/pages/LegalPage.jsx'), /<GlassSettings plain language=\{language\} onLanguageChange=\{changeLanguage\} \/>/)
})

test('light-mode helper text keeps enough contrast', () => {
  assert.match(read('src/index.css').replace(/\r\n/g, '\n'), /html:not\(\.dark\) \.text-gray-400 \{\n {2}color: #6b7280;/)
})

test('LEG-13: the board editor shows the photo rule', () => {
  assert.match(read('src/components/scrap/ScrapBoardEditor.jsx'),
    /직접 찍었거나 사용 허락을 받은 사진만 사용 · 얼굴이 보이면 본인 동의 필요/)
})
