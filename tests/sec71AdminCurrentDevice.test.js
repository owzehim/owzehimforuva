// SEC-71: administrator rights count only on the account's current device.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const dir = 'supabase/migrations'
const files = readdirSync(dir).filter((name) => name.endsWith('.sql')).sort()
const read = (name) => readFileSync(`${dir}/${name}`, 'utf8')

test('the newest is_admin() checks the role, the verified login and the current device', () => {
  const newest = files.filter((name) => /CREATE OR REPLACE FUNCTION public\.is_admin\(\)/.test(read(name))).at(-1)
  const body = read(newest).split('CREATE OR REPLACE FUNCTION public.is_admin()')[1].split('$function$')[1]
  assert.match(body, /'app_access'\) = 'true'/)
  assert.match(body, /FROM public\.admin_roles/)
  assert.match(body, /AND public\.is_current_device_session\(\)/)
  assert.doesNotMatch(body, /\bOR\b/)
})

test('is_current_device_session() never calls is_admin() (no recursion)', () => {
  for (const name of files) {
    for (const part of read(name).split(/CREATE OR REPLACE FUNCTION public\.is_current_device_session\(\)/).slice(1)) {
      assert.ok(!part.split('$function$')[1]?.includes('is_admin('), name)
    }
  }
})

test('marking a flagged check-in as reviewed is recorded in the admin audit', () => {
  assert.match(read('20261226100000_sec71_admin_current_device.sql'),
    /CREATE TRIGGER audit_admin_changes\s+AFTER INSERT OR UPDATE OR DELETE ON public\.checkin_review_decisions\s+FOR EACH ROW EXECUTE FUNCTION public\.log_admin_action\(\)/)
})
