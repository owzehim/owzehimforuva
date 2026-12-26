// LEG-16 / LEG-13: approved wording and behaviour (maintainer, 2026-12-26).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(path, 'utf8')

test('the public carousel can be stopped and starts stopped with reduced motion', () => {
  const page = read('src/pages/PublicPage.jsx')
  assert.match(page, /aria-label=\{autoPlayStopped \? '자동 넘김 시작' : '자동 넘김 정지'\}/)
  assert.match(page, /prefers-reduced-motion: reduce/)
  assert.equal(page.match(/if \(autoPlayStopped\) return undefined/g)?.length, 2, 'slides and photos both stop')
  assert.match(page, /aria-label=\{`\$\{index \+ 1\}번째 소개 화면`\}/)
})

test('place photos are described with the place name', () => {
  const card = read('src/components/SpotCard.jsx')
  assert.match(card, /alt=\{`\$\{placeName\} 사진 \$\{imgIndex \+ 1\}`\}/)
  assert.match(card, /alt=\{`\$\{placeName\} 사진 \$\{index \+ 1\}`\}/)
  assert.equal(card.match(/placeName=\{selected\.name\}/g)?.length, 5)
  assert.match(read('src/components/scrap/ScrapBoardViewer.jsx'), /`\$\{placeName\} 낙서장 사진`/)
})

test('pages with a language switch announce the language', () => {
  for (const page of ['LegalPage', 'LegalConsentPage']) {
    assert.match(read(`src/pages/${page}.jsx`), /useDocumentLanguage\(language\)/)
  }
})

test('light-mode helper text keeps enough contrast', () => {
  assert.match(read('src/index.css').replace(/\r\n/g, '\n'), /html:not\(\.dark\) \.text-gray-400 \{\n {2}color: #6b7280;/)
})

test('LEG-13: the board editor shows the photo rule', () => {
  assert.match(read('src/components/scrap/ScrapBoardEditor.jsx'),
    /직접 찍었거나 사용 허락을 받은 사진만 사용 · 얼굴이 보이면 본인 동의 필요/)
})
