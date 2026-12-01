// CITS report v5, pre-launch item 10: legal texts and the code they describe.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { legalDocuments, LEGAL_DOCUMENT_VERSION } from '../src/content/legalDocuments.js'
import { buildReportNotice, noticeNeedsFacts, FACTS_PLACEHOLDER } from '../src/domain/reportNotice.js'

const read = (path) => readFileSync(path, 'utf8')

test('GDPR-27 / GDPR-30 / GDPR-28: privacy policy wording (EN and KO)', () => {
  const en = legalDocuments.privacy.body
  const ko = legalDocuments.privacy.ko.body
  assert.match(en, /Check-in limits and misuse checks: .*3 different locations per day.*kept for 90 days.*Article 6\(1\)\(f\)/)
  assert.match(ko, /체크인 제한과 부정 사용 점검: .*3곳.*90일간 보관/)
  assert.doesNotMatch(en, /15 or more days/)
  assert.match(en, /Your right to object: /)
  assert.match(ko, /이의를 제기할 권리: /)
  assert.match(en, /EU-U\.S\. Data Privacy Framework .*standard contractual clauses/)
  assert.match(en, /"my location" .*only on your device/)
  assert.match(en, /their account ID \(a random code that contains no name/)
  assert.doesNotMatch(en, /random account code/)
  assert.doesNotMatch(ko, /무작위 계정 코드로만/)
})

test('Terms: the 3-locations-a-day limit (EN and KO)', () => {
  assert.match(legalDocuments.terms.body, /up to 3 different partner locations per day/)
  assert.match(legalDocuments.terms.ko.body, /하루\(암스테르담 시간 기준\)에 서로 다른 제휴 매장 3곳까지/)
})

test('New legal version: server and app agree, the replaced version is archived', () => {
  assert.equal(LEGAL_DOCUMENT_VERSION, '2026-12-01-01')
  assert.match(read('supabase/functions/_shared/legalConsent.js'), /CURRENT_LEGAL_DOCUMENT_VERSION = '2026-12-01-01'/)
  assert.match(read('src/content/legalArchiveIndex.js'), /LEGAL_ARCHIVE = \[\s+\{ version: '2026-11-13-02', available: true \}/)
  const archived = JSON.parse(read('src/content/legal-archive/2026-11-13-02.json'))
  assert.equal(archived.version, '2026-11-13-02')
  assert.match(archived.documents.privacy.body, /random account code/, 'archive keeps the old wording')
})

test('LEG-14: report notices carry the DSA statement of reasons, KO + EN', () => {
  const author = buildReportNotice({ recipientKind: 'author', decision: 'content_hidden', reason: 'privacy' })
  assert.match(author.outcome, /적용 범위: /)
  assert.match(author.outcome, /근거: 커뮤니티 가이드라인 1조/)
  assert.match(author.outcome, /자동화된 수단은 사용하지 않았습니다/)
  assert.match(author.outcome, /6개월 안에 .*분쟁조정기구.*법원/)
  assert.match(author.outcome, /\[English\][\s\S]*out-of-court dispute settlement/)
  assert.ok(author.outcome.includes(FACTS_PLACEHOLDER))
  assert.equal(noticeNeedsFacts(author.outcome), true, 'facts must be written before sending')
  assert.equal(noticeNeedsFacts(author.outcome.replace(FACTS_PLACEHOLDER, '직원 실명을 언급함')), false)
  assert.ok(author.outcome.length <= 3000, 'fits the server limit')

  const reporter = buildReportNotice({ recipientKind: 'reporter', decision: 'no_action', reason: 'community_guidelines' })
  assert.equal(noticeNeedsFacts(reporter.outcome), false)
  assert.match(reporter.subject, /Outcome of your report/)
  assert.match(read('src/pages/AdminPage.jsx'), /noticeNeedsFacts\(outcome\)/)
})

test('GDPR-27 code: 15-day rule gone, 90-day cleanup in the daily job, review mark in the export', () => {
  const sql = read('supabase/migrations/20261201100000_gdpr27_checkin_review_retention.sql')
  assert.doesNotMatch(sql, /same_store_frequent'/)
  assert.match(sql, /reviewed_at < now\(\) - interval '90 days'/)
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.cleanup_old_checkin_review_decisions\(\) FROM PUBLIC, anon, authenticated/)
  assert.match(read('supabase/functions/privacy-retention-sync/index.ts'), /rpc\('cleanup_old_checkin_review_decisions'\)/)
  assert.match(read('supabase/functions/_shared/memberDataExport.js'), /table: 'checkin_review_decisions'/)
  assert.doesNotMatch(read('src/components/admin/CheckinReviewTab.jsx'), /same_store_frequent/)
})

test('GDPR-28 / GDPR-31 / LEG-15 code', () => {
  const sync = read('supabase/functions/_shared/checkinSheetSync.ts')
  assert.match(sync, /const MEMBER_COLUMNS = 'membership_valid_until, membership_ended_at, identity_anonymized_at, account_status'/)
  const sentry = read('src/lib/errorMonitoring.js')
  assert.match(sentry, /integration\.name !== 'BrowserSession'/)
  assert.match(sentry, /sendClientReports: false/)
  assert.match(read('src/components/SpotCard.jsx'), /QR Check-IN으로 방문이 확인된 회원의 평가만 반영합니다/)
  assert.match(read('src/components/GoodToKnowNotesPanel.jsx'), /배지가 있는 한마디만 QR 방문 확인/)
})
