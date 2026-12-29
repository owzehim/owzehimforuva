// LEG-15: how reviews are collected, shown in a "?" bubble next to each heading
// (wording chosen by the maintainer, 2026-12-03).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(path, 'utf8')

test('the three headings carry the approved bubble texts', () => {
  const card = read('src/components/SpotCard.jsx')
  assert.match(card, /<InfoTip label=\{t\('멤버 평가'\)\}>\{t\('실제로 매장 방문을 완료한 방문자의 후기만 모아볼 수 있습니다\.'\)\}<\/InfoTip>/)
  assert.match(card, /<InfoTip label=\{t\('우슐랭'\)\}>\{t\('UvA-IN 운영진이 직접 매긴 평가입니다\.'\)\}<\/InfoTip>/)
  const notes = read('src/components/GoodToKnowNotesPanel.jsx')
  assert.match(notes, /<InfoTip label=\{t\('가본 사람 한마디'\)\}>\s+\{tNodes\('방문자들이 남긴 한마디입니다\. \{badge\} 배지가 있는 글은 방문이 확인된 후기입니다\.', \{\s+badge: <Footprints [^>]*\/>,\s+\}\)\}\s+<\/InfoTip>/)
})

test('the bubble opens on tap and is reachable for screen readers', () => {
  const tip = read('src/components/InfoTip.jsx')
  assert.match(tip, /aria-label=\{ariaLabel \|\| t\('\{label\} 안내', \{ label \}\)\}/, 'default label unless the caller gives one')
  assert.match(tip, /aria-expanded=\{open\}/)
  assert.match(tip, /role="tooltip"/)
  assert.match(tip, /onClick=\{\(event\) => \{\s+event\.stopPropagation\(\)\s+setOpen\(\(current\) => !current\)/)
  assert.match(tip, /if \(event\.key === 'Escape'\)/)
  assert.match(tip, /createPortal\(/, 'rendered at page level so card overflow cannot clip it')
  assert.match(tip, /h-6 w-6/, 'touch target of 24px')
})

test('the "?" sits right after the title and the bubble stays inside the review box', () => {
  const tip = read('src/components/InfoTip.jsx')
  assert.match(tip, /closest\('\[data-info-tip-bounds\]'\)/)
  assert.match(tip, /-ml-\[1\.75px\]/)
  assert.match(read('src/components/SpotCard.jsx'), /aria-label=\{t\('리뷰 박스'\)\}\s+data-info-tip-bounds/)
  for (const file of ['src/components/SpotCard.jsx', 'src/components/GoodToKnowNotesPanel.jsx']) {
    assert.doesNotMatch(read(file), /flex items-center gap-1[^"]*text-xs font-semibold text-gray-500">\s+(\{t\(')?(멤버 평가|우슐랭|가본 사람 한마디)/, file)
  }
})

test('the sign-up birth-year "?" opens its bubble above the field', () => {
  const tip = read('src/components/InfoTip.jsx')
  assert.match(tip, /placement === 'top' \? rect\.top - 6 : rect\.bottom \+ 6/)
  assert.match(tip, /translateY\(-100%\)/)
  assert.match(read('src/pages/RegistrationPage.jsx'), /<InfoTip label=\{t\.yearOfBirth\} ariaLabel=\{t\.yearOfBirthInfo\} placement="top">/)
})
