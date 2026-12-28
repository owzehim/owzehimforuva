// 2026-12-06: Google Sheets keep only what a feature needs.
// Partner sheets: no review date and no audit dates. Master v13: no membership
// status/dates, no exact claim/review/audit times, one Review Items column,
// rows deleted 12 months after the scan date.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { legalDocuments, LEGAL_DOCUMENT_VERSION } from '../src/content/legalDocuments.js'
import { CURRENT_LEGAL_DOCUMENT_VERSION } from '../supabase/functions/_shared/legalConsent.js'

const read = (path) => readFileSync(path, 'utf8')

test('legal version 2026-12-06-02 or later: server and app agree, 2026-12-06-01 is archived', () => {
  // 2026-12-06-02 was itself replaced by 2026-12-06-03 (see legacyFieldsDeletedWording below).
  assert.ok(LEGAL_DOCUMENT_VERSION >= '2026-12-06-02')
  assert.equal(CURRENT_LEGAL_DOCUMENT_VERSION, LEGAL_DOCUMENT_VERSION)
  assert.match(read('src/content/legalArchiveIndex.js'), /\{ version: '2026-12-06-01', available: true \}/)
  const archived = JSON.parse(read('src/content/legal-archive/2026-12-06-01.json'))
  assert.equal(archived.version, '2026-12-06-01')
  assert.match(archived.documents.privacy.body, /selected review tags, and review date for that visit/, 'archive keeps the old wording')
})

test('terms and privacy no longer promise partners the review date (EN and KO)', () => {
  for (const doc of [legalDocuments.terms, legalDocuments.privacy]) {
    assert.doesNotMatch(doc.body, /and review date/)
    assert.doesNotMatch(doc.ko.body, /리뷰 날짜/)
  }
  assert.match(legalDocuments.terms.body, /the partner is not told when the review was written/)
  assert.match(legalDocuments.privacy.body, /It does not show when a review was written\./)
  assert.match(legalDocuments.privacy.body, /visit, reward and rating records \(no membership status or membership dates\)/)
  assert.match(legalDocuments.privacy.body, /internal Master records sent through Google services are deleted the same way, 12 months after the visit date/)
  assert.match(legalDocuments.privacy.ko.body, /내부 Master 기록도 같은 방식으로 방문일로부터 12개월이 지나면 삭제됩니다/)
  assert.equal(legalDocuments.terms.effectiveDate, '6 December 2026')
})

test('partner script v13 keeps no review or audit dates', () => {
  const gs = read('scripts/apps-script/partner-owner.gs')
  assert.match(gs, /const COLUMN_COUNT = 12;/)
  assert.doesNotMatch(gs, /review_submitted_at|created_at_date|updated_at_date/)
  assert.match(gs, /row\[COL\.date - 1\] = value\(data\.date\);/, 'a review-created row uses the visit date')
})

test('master script v13: 12-month retention by scan date, no membership columns', () => {
  const gs = read('scripts/apps-script/master-sheet.gs')
  assert.match(gs, /const COLUMN_COUNT = 18;/)
  assert.match(gs, /const RETENTION_MONTHS = 12;/)
  assert.doesNotMatch(gs, /membership_valid_until|membership_ended_at|identity_anonymized_at|account_status|(claimed_at|submitted_at|created_at|updated_at)_time/)
})

test('legacyFieldsDeletedWording: 2026-12-06-03 says the old sign-up values were deleted, 2026-12-06-02 is archived', () => {
  // 2026-12-06-03 was itself replaced by 2026-12-06-04 (see mapTilerLocationWording below).
  assert.ok(LEGAL_DOCUMENT_VERSION >= '2026-12-06-03')
  assert.match(read('src/content/legalArchiveIndex.js'), /\{ version: '2026-12-06-02', available: true \}/)
  const archived = JSON.parse(read('src/content/legal-archive/2026-12-06-02.json'))
  assert.equal(archived.version, '2026-12-06-02')
  assert.match(archived.documents.privacy.body, /may still have their major/, 'archive keeps the old wording')
  const en = read('src/content/legalDocuments.js')
  const ko = read('src/content/legalDocumentsKo.js')
  assert.match(en, /and the original values were then deleted\./)
  assert.doesNotMatch(en, /may still have their major/)
  assert.match(ko, /원래 값을 삭제했습니다\./)
  assert.doesNotMatch(ko, /출생 연도가 남아 있을 수 있으며/)
})

test('mapTilerLocationWording: 2026-12-06-04 added the MapTiler sentence, 2026-12-06-03 is archived', () => {
  // 2026-12-06-04 was itself replaced by 2026-12-09-01 (see profilePhotoGuidelines below).
  assert.ok(LEGAL_DOCUMENT_VERSION >= '2026-12-06-04')
  assert.match(read('src/content/legalArchiveIndex.js'), /\{ version: '2026-12-06-04', available: true \},\s+\{ version: '2026-12-06-03', available: true \}/)
  const archived = JSON.parse(read('src/content/legal-archive/2026-12-06-03.json'))
  assert.equal(archived.version, '2026-12-06-03')
  assert.doesNotMatch(archived.documents.privacy.body, /MapTiler can see which map area was requested/, 'archive keeps the old wording')
  assert.match(read('src/content/legalDocuments.js'), /so MapTiler can see which map area was requested\./)
  assert.match(read('src/content/legalDocumentsKo.js'), /MapTiler는 요청된 지도 영역을 알 수 있습니다\./)
})

test('profilePhotoGuidelines: 2026-12-09-01 says profile photos follow the content rules and how to report one, 2026-12-06-04 is archived', () => {
  // 2026-12-09-01 was itself replaced by 2026-12-28-01 (see bugReports.test.js).
  assert.ok(LEGAL_DOCUMENT_VERSION >= '2026-12-09-01')
  assert.match(read('src/content/legalArchiveIndex.js'), /\{ version: '2026-12-09-01', available: true \},\s+\{ version: '2026-12-06-04', available: true \}/)
  const archived = JSON.parse(read('src/content/legal-archive/2026-12-06-04.json'))
  assert.equal(archived.version, '2026-12-06-04')
  assert.doesNotMatch(archived.documents.community.body, /profile photo/, 'archive keeps the old wording')
  const en = read('src/content/legalDocuments.js')
  const ko = read('src/content/legalDocumentsKo.js')
  assert.match(en, /These rules also apply to your profile photo/)
  assert.match(en, /UvA-IN may remove reviews or profile photos that violate these guidelines\./)
  assert.match(en, /To report a profile photo, report a note it appears with/)
  assert.match(ko, /이 규칙은 노트 옆에 다른 회원에게 표시되는 프로필 사진에도 적용됩니다\./)
  assert.match(ko, /리뷰나 프로필 사진을 삭제할 수 있습니다\./)
  assert.match(ko, /프로필 사진을 신고하려면 그 사진이 표시된 노트를 신고하고/)
})
