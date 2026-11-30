// Table cleanup (2026-11-30): unused objects removed, related tables merged.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const read = (path) => readFileSync(path, 'utf8')
const part1 = read('supabase/migrations/20261130140000_table_cleanup_and_merge.sql')
const part2 = read('supabase/migrations/20261130150000_drop_merged_tables.sql')

const OLD_TABLES = [
  'restaurant_comments', 'restaurant_comment_reports', 'restaurant_comments_safe',
  'partnership_integrations', 'partnership_apps_script_secrets', 'partnership_checkin_tokens',
  'checkin_sheet_queue', 'review_sheet_queue', 'reward_claim_sheet_queue',
  'email_confirmation_return_signals', 'password_reset_return_signals',
]

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(js|jsx|ts|tsx)$/.test(name) ? [path] : []
  })
}

test('part 1 refuses to drop anything that still holds data', () => {
  assert.match(part1, /IF EXISTS \(SELECT 1 FROM public\.restaurant_comments\) THEN\s+RAISE EXCEPTION/)
  assert.match(part1, /IF EXISTS \(SELECT 1 FROM public\.restaurant_comment_reports\) THEN\s+RAISE EXCEPTION/)
  assert.match(part1, /legacy Apps Script addresses/)
})

test('the privacy jobs lose only their comment cleanup, guarded by a fingerprint', () => {
  assert.match(part1, /'public\.complete_privacy_sheet_sync\(uuid, boolean\)'::regprocedure, '[0-9a-f]{32}'/)
  assert.match(part1, /'public\.finish_privacy_retention_database\(uuid\)'::regprocedure, '[0-9a-f]{32}'/)
  assert.match(part1, /differs from the reviewed version/)
  assert.match(part1, /DELETE FROM public\\\\\.restaurant_comments WHERE user_id = p_user_id;/)
})

test('merged tables are server-only and keep the old rules', () => {
  for (const table of ['partnership_private', 'sheet_queue', 'auth_return_signals']) {
    assert.match(part1, new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY;`), table)
    assert.match(part1, new RegExp(`REVOKE ALL ON TABLE public\\.${table} FROM PUBLIC, anon, authenticated;`), table)
  }
  // One row per store; secret and QR token keep their format checks.
  assert.match(part1, /partnership_id text PRIMARY KEY REFERENCES public\.partnerships\(id\) ON DELETE CASCADE/)
  assert.match(part1, /CHECK \(length\(apps_script_secret\) >= 32\)/)
  assert.match(part1, /CHECK \(checkin_token ~ '\^\[A-Za-z0-9_-\]\{22\}\$'\)/)
  assert.match(part1, /apps_script_secret_enabled boolean NOT NULL DEFAULT false/)
  // One queue row per check-in (or reward) and Sheet, as the old UNIQUE constraints did.
  assert.match(part1, /queue_key text GENERATED ALWAYS AS/)
  assert.match(part1, /CHECK \(kind IN \('checkin', 'review', 'reward_claim'\)\)/)
  assert.match(part1, /PRIMARY KEY \(kind, token_hash\)/)
  // Every store still gets its private row automatically.
  assert.match(part1, /CREATE TRIGGER create_partnership_private\s+AFTER INSERT ON public\.partnerships/)
  assert.match(part1, /REVOKE ALL ON FUNCTION public\.reissue_checkin_qr\(text\) FROM PUBLIC, anon, authenticated;/)
})

test('part 2 copies late rows before it drops the old tables', () => {
  const firstDrop = part2.indexOf('DROP TABLE')
  assert.ok(part2.indexOf('INSERT INTO public.sheet_queue') < firstDrop)
  assert.ok(part2.indexOf('INSERT INTO public.auth_return_signals') < firstDrop)
  for (const table of OLD_TABLES.slice(3)) {
    assert.match(part2, new RegExp(`DROP TABLE public\\.${table};`), table)
  }
})

test('no app or Edge Function code uses a removed or merged table', () => {
  const files = [...sourceFiles('src'), ...sourceFiles('supabase/functions')]
  for (const file of files) {
    const text = read(file)
    for (const table of OLD_TABLES) {
      assert.ok(!new RegExp(`['"\`]${table}['"\`]`).test(text), `${file} still uses ${table}`)
    }
  }
})

test('Sheet code uses the merged tables', () => {
  for (const file of ['checkinSheetSync.ts', 'reviewSheetSync.ts', 'rewardClaimSheetSync.ts']) {
    const text = read(`supabase/functions/_shared/${file}`)
    assert.match(text, /from\('partnership_private'\)/, file)
    assert.match(text, /QUEUE_TABLE = SHEET_QUEUE_TABLE/, file)
    assert.match(text, /onConflict: 'queue_key'/, file)
  }
  const queue = read('supabase/functions/_shared/sheetQueue.ts')
  assert.equal((queue.match(/\.eq\('kind', kind\)/g) || []).length, 2)
})
