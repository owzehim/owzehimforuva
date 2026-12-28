// Bug reports: Settings > 버그 신고 and the admin 버그 신고 tab.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { BUG_REPORT_AREAS, bugReportAreaLabel, describeDevice } from '../src/domain/bugReport.js'
import { LEGAL_DOCUMENT_VERSION, legalDocuments } from '../src/content/legalDocuments.js'
import { MEMBER_EXPORT_SECTIONS } from '../supabase/functions/_shared/memberDataExport.js'

const read = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n')
const migration = read('supabase/migrations/20261228120000_bug_reports.sql')
const archive = read('supabase/migrations/20261228190000_admin_report_archive.sql')

test('the form offers exactly the areas the database accepts', () => {
  const allowed = migration.match(/area IN \(([^)]*)\)/)[1].match(/[a-z]+/g)
  assert.deepEqual(BUG_REPORT_AREAS.map((area) => area.key), allowed)
  assert.equal(bugReportAreaLabel('map'), '지도')
})

test('a bug report has no minimum length, but cannot be empty', () => {
  assert.match(archive, /CHECK \(char_length\(description\) BETWEEN 1 AND 2000\)/)
  const dialog = read('src/components/BugReportDialog.jsx')
  assert.match(dialog, /const ready = Boolean\(area && description\.trim\(\)\)/)
  assert.doesNotMatch(dialog, /10자/)
})

test('taking a report off the list hides it and keeps the record', () => {
  const body = archive.match(/FUNCTION public\.admin_archive_report[\s\S]*?\$function\$;/)[0]
  assert.match(body, /IF NOT public\.is_admin\(\) THEN/)
  assert.match(body, /b\.reviewed_at IS NOT NULL/)
  assert.match(body, /r\.status = 'resolved'/)
  // Never deletes, and never restarts the retention period.
  assert.doesNotMatch(archive, /DELETE FROM/)
  assert.doesNotMatch(body, /SET reviewed_at/)
  assert.match(archive, /REVOKE ALL ON FUNCTION public\.admin_archive_report\(text, uuid\) FROM PUBLIC, anon;/)
  assert.ok(read('supabase/checks/permission-check.sql').includes("'admin_archive_report'"))
  assert.match(archive, /AND b\.archived_at IS NULL/)
  assert.match(read('src/pages/AdminPage.jsx'), /\.is\('archived_at', null\)/)
})

test('the device line holds the type only, not the full user agent', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
  const samsung = 'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36'
  const edge = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0'
  assert.equal(describeDevice(iphone, { standalone: true }), 'iPhone iOS 18.1 · Safari 18.1 · PWA')
  assert.equal(describeDevice(samsung), 'Android 14 · Samsung Internet 26')
  assert.equal(describeDevice(edge), 'Windows · Edge 140')
  assert.equal(describeDevice(undefined), '')
})

test('members and visitors cannot touch the table directly', () => {
  assert.match(migration, /ALTER TABLE public\.bug_reports ENABLE ROW LEVEL SECURITY;/)
  assert.match(migration, /REVOKE ALL ON TABLE public\.bug_reports FROM PUBLIC, anon, authenticated;/)
  assert.doesNotMatch(migration, /GRANT [A-Z, ]+ ON TABLE public\.bug_reports TO (anon|authenticated)/)
  assert.match(migration, /NOT public\.is_current_device_session\(\)/)
  assert.match(migration, /WHERE public\.is_admin\(\)/)
  assert.match(migration, /IF NOT public\.is_admin\(\) THEN/)
  const check = read('supabase/checks/permission-check.sql')
  for (const name of ['submit_bug_report', 'admin_list_bug_reports', 'admin_set_bug_report_reviewed']) {
    assert.ok(check.includes(`'${name}'`), name)
    assert.match(migration, new RegExp(`REVOKE ALL ON FUNCTION public\\.${name}\\([^)]*\\) FROM PUBLIC, anon;`))
  }
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.cleanup_old_bug_reports\(\) FROM PUBLIC, anon, authenticated;/)
})

test('bug reports are exported, deleted with the account and removed on time', () => {
  assert.ok(MEMBER_EXPORT_SECTIONS.some((section) => section.table === 'bug_reports' && section.filter === 'user_id'))
  assert.match(migration, /user_id uuid NOT NULL REFERENCES auth\.users\(id\) ON DELETE CASCADE/)
  assert.match(migration, /reviewed_at < now\(\) - interval '90 days'\s+OR b\.created_at < now\(\) - interval '12 months'/)
  assert.match(read('supabase/functions/privacy-retention-sync/index.ts'), /admin\.rpc\('cleanup_old_bug_reports'\)/)
})

test('the privacy policy 2026-12-28-01 describes bug reports, 2026-12-09-01 is archived', () => {
  assert.ok(LEGAL_DOCUMENT_VERSION >= '2026-12-28-01')
  const { privacy } = legalDocuments
  assert.match(privacy.body, /Bug reports are deleted 90 days after we have reviewed them, and at the latest 12 months/)
  assert.match(privacy.ko.body, /검토를 마친 뒤 90일이 지나면 삭제하며, 늦어도 신고한 날부터 12개월/)
  assert.ok(read('src/content/legalArchiveIndex.js').includes("{ version: '2026-12-09-01', available: true }"))
  const archived = JSON.parse(read('src/content/legal-archive/2026-12-09-01.json'))
  assert.doesNotMatch(archived.documents.privacy.body, /bug report/i)
})
