// Grouped sign-up fields (2026-12-06): faculty, region of origin and a 4-year
// birth-year range replace the exact major, country, year of birth and year of
// study.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { legalDocuments, LEGAL_DOCUMENT_VERSION } from '../src/content/legalDocuments.js'
import { CURRENT_LEGAL_DOCUMENT_VERSION } from '../supabase/functions/_shared/legalConsent.js'
import { FACULTY_VALUES, REGION_VALUES } from '../supabase/functions/_shared/memberDemographics.js'

const read = path => readFileSync(path, 'utf8')
const migration = read('supabase/migrations/20261206100000_grouped_member_demographics.sql')

test('legal version 2026-12-06-01 or later: server and app agree, 2026-12-01-01 is archived', () => {
  // 2026-12-06-01 was itself replaced by 2026-12-06-02 (see sheetMinimisation.test.js).
  assert.ok(LEGAL_DOCUMENT_VERSION >= '2026-12-06-01')
  assert.equal(CURRENT_LEGAL_DOCUMENT_VERSION, LEGAL_DOCUMENT_VERSION)
  assert.match(read('src/content/legalArchiveIndex.js'), /\{ version: '2026-12-01-01', available: true \}/)
  const archived = JSON.parse(read('src/content/legal-archive/2026-12-01-01.json'))
  assert.equal(archived.version, '2026-12-01-01')
  assert.match(archived.documents.privacy.body, /year of study \(where your programme has one\) and major/, 'archive keeps the old wording')
})

test('privacy policy describes the grouped fields in EN and KO, not the old exact ones', () => {
  const en = legalDocuments.privacy.body
  const ko = legalDocuments.privacy.ko.body
  assert.match(en, /education level \(foundation, bachelor, master or alumni\) and faculty; these are required/)
  assert.match(en, /the exact year is not sent to us or stored/)
  assert.doesNotMatch(en, /if you give your year of birth, it is also used to confirm the minimum age/)
  assert.match(ko, /단과대학을 수집하며/)
  assert.match(ko, /정확한 연도는 UvA-IN에 전송되거나 저장되지 않습니다/)
  assert.doesNotMatch(ko, /학년\(해당 과정에 학년이 있는 경우\), 전공을 수집하며/)
})

test('the database accepts exactly the same faculty and region values as the app', () => {
  for (const value of [...FACULTY_VALUES, ...REGION_VALUES]) {
    assert.match(migration, new RegExp(`'${value}'`), value)
  }
  const facultyCheck = migration.slice(migration.indexOf('members_faculty_check'), migration.indexOf('members_region_of_origin_check'))
  assert.deepEqual([...facultyCheck.matchAll(/'([a-z_]+)'/g)].map(m => m[1]), FACULTY_VALUES)
  const regionCheck = migration.slice(migration.indexOf('members_region_of_origin_check'), migration.indexOf('members_birth_year_group_check'))
  assert.deepEqual([...regionCheck.matchAll(/'([a-z_]+)'/g)].map(m => m[1]), REGION_VALUES)
})

test('migration keeps the helpers private and clears grouped fields on anonymisation', () => {
  assert.doesNotMatch(migration, /FUNCTION public\./, 'no new public functions')
  assert.match(migration, /REVOKE ALL ON FUNCTION private\.members_derive_grouped_fields\(\) FROM PUBLIC, anon, authenticated/)
  assert.match(migration, /IF NEW\.identity_anonymized_at IS NOT NULL THEN\s+NEW\.faculty := NULL;\s+NEW\.region_of_origin := NULL;\s+NEW\.birth_year_group := NULL;/)
  assert.doesNotMatch(migration, /DROP COLUMN/, 'old columns are dropped in a later, separate migration')
})

test('the sign-up form has no country, major or year-of-study lists and never sends the exact year', () => {
  const page = read('src/pages/RegistrationPage.jsx')
  assert.doesNotMatch(page, /const COUNTRIES|const MAJOR_OPTIONS|yearNumber|getYearOptions/)
  const repository = read('src/api/memberRepository.js')
  assert.doesNotMatch(repository, /year_of_birth|country_of_origin|year_number|\bmajor\b/)
  assert.match(repository, /birth_year_group: birthYearGroup/)
})
