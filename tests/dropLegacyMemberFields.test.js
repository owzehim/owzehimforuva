// 2026-12-06: the exact sign-up fields and the statistics copy are dropped.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(path, 'utf8')
const migration = read('supabase/migrations/20261206110000_drop_legacy_member_fields.sql')
const code = migration.replace(/^\s*--.*$/gm, '')
const OLD = ['major', 'country_of_origin', 'year_of_birth', 'year_number']

test('migration drops the old columns, the statistics copy and the conversion helpers', () => {
  for (const column of OLD) assert.match(code, new RegExp(`DROP COLUMN IF EXISTS ${column}[,;]`), column)
  assert.match(code, /DROP TABLE IF EXISTS public\.member_analytics_profiles;/)
  assert.match(code, /DROP TRIGGER IF EXISTS trg_sync_member_analytics_profile ON public\.members;/)
  assert.match(code, /DROP TRIGGER IF EXISTS members_derive_grouped_fields ON public\.members;/)
  for (const fn of ['legacy_major_faculty', 'legacy_country_region', 'legacy_birth_year_group', 'members_derive_grouped_fields']) {
    assert.match(code, new RegExp(`DROP FUNCTION IF EXISTS private\\.${fn}\\(`), fn)
  }
  assert.doesNotMatch(code, /CASCADE/, 'a hidden dependency must stop the migration, not be dropped with it')
})

test('the old nightly job is stopped and its function dropped', () => {
  assert.match(code, /cron\.unschedule\(jobid\)/)
  assert.match(code, /IF EXISTS \(SELECT 1 FROM pg_namespace WHERE nspname = 'cron'\)/, 'DEV has no pg_cron')
  assert.match(code, /DROP FUNCTION IF EXISTS public\.anonymize_expired_members\(\);/)
})

test('rewritten functions no longer name the old columns or the statistics table', () => {
  const functions = code.slice(code.indexOf('CREATE OR REPLACE FUNCTION'), code.indexOf('DROP TRIGGER'))
  for (const column of OLD) assert.doesNotMatch(functions, new RegExp(`\\b${column}\\b`), column)
  assert.doesNotMatch(functions, /member_analytics_profiles/)
  for (const fn of ['anonymize_expired_members_for_sheets', 'queue_expired_member_anonymizations', 'complete_privacy_sheet_sync', 'finish_privacy_retention_database']) {
    assert.match(functions, new RegExp(`CREATE OR REPLACE FUNCTION public\\.${fn}\\(`), fn)
  }
  assert.equal((functions.match(/SECURITY DEFINER/g) || []).length, 4)
})

test('Edge Functions no longer read or write the dropped fields', () => {
  const files = [
    'supabase/functions/complete-member-registration/index.ts',
    'supabase/functions/delete-my-account/index.ts',
    'supabase/functions/_shared/memberDataExport.js',
  ]
  for (const file of files) {
    const source = read(file).replace(/^\s*\/\/.*$/gm, '')
    assert.doesNotMatch(source, /member_analytics_profiles/, file)
    for (const column of ['country_of_origin', 'year_of_birth', 'year_number']) {
      assert.doesNotMatch(source, new RegExp(`\\b${column}\\b`), `${file}: ${column}`)
    }
    assert.doesNotMatch(source, /profile\.major|registration\.major|\bmajor,/, file)
  }
})
