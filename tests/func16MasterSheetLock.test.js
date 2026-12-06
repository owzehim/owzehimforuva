// FUNC-16: the Master sheet script writes only while it holds the script lock,
// and new Sheet queue rows are not retried while the direct send is running.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

function lockedSheet(rows, maxColumns, lock) {
  const data = rows.map((row) => [...row])
  let maxCols = maxColumns
  const mustHold = (what) => assert.ok(lock.held, `${what} ran without the script lock`)
  const touch = (r) => { while (data.length < r) data.push([]) }
  return {
    data,
    getMaxColumns: () => maxCols,
    insertColumnsAfter: (_after, count) => { mustHold('insertColumnsAfter'); maxCols += count },
    deleteColumns: (start, count) => { mustHold('deleteColumns'); data.forEach((l) => l.splice(start - 1, count)); maxCols -= count },
    deleteRows: (start, count) => { mustHold('deleteRows'); data.splice(start - 1, count) },
    getLastRow: () => data.length,
    setFrozenRows: () => {},
    getRange: (row, col, numRows = 1, numCols = 1) => ({
      getValues: () => Array.from({ length: numRows }, (_, i) => Array.from({ length: numCols }, (_, j) => {
        touch(row + i)
        return data[row + i - 1][col + j - 1] ?? ''
      })),
      setValues: (values) => {
        mustHold('setValues')
        values.forEach((line, i) => line.forEach((v, j) => { touch(row + i); data[row + i - 1][col + j - 1] = v }))
      },
      setValue: (v) => { mustHold('setValue'); touch(row); data[row - 1][col - 1] = v },
      clearContent: () => {
        mustHold('clearContent')
        for (let i = 0; i < numRows; i++) for (let j = 0; j < numCols; j++) if (data[row + i - 1]) data[row + i - 1][col + j - 1] = ''
      },
    }),
  }
}

async function loadMaster(sheet, lock, properties = {}) {
  const code = await readFile('scripts/apps-script/master-sheet.gs', 'utf8')
  const store = { MASTER_APPS_SCRIPT_SECRET: 'x'.repeat(40), ...properties }
  const context = {
    SpreadsheetApp: { openById: () => ({ getSheetByName: () => sheet }) },
    Utilities: { formatDate: () => '10/11/2026' },
    ContentService: { createTextOutput: (t) => ({ setMimeType: () => t }), MimeType: { JSON: 'json' } },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key) => (key in store ? store[key] : null),
        setProperty: (key, value) => { store[key] = value },
      }),
    },
    LockService: {
      getScriptLock: () => ({
        waitLock() { assert.equal(lock.held, false, 'lock taken twice'); lock.held = true; lock.taken += 1 },
        releaseLock() { lock.held = false; lock.released += 1 },
        hasLock: () => lock.held,
      }),
    },
    console: { log() {} },
  }
  vm.createContext(context)
  vm.runInContext(code, context)
  return context
}

const post = (ctx, body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ __uvain_shared_secret: 'x'.repeat(40), ...body }) } }))

test('FUNC-16: every Master write runs under one script lock, released once', async () => {
  const lock = { held: false, taken: 0, released: 0 }
  const sheet = lockedSheet([], 18, lock)
  const ctx = await loadMaster(sheet, lock, { MASTER_LAYOUT: 'v13' })

  assert.equal(post(ctx, { type: 'master', redemption_id: 'R1', user_id: 'u1' }).success, true)
  assert.equal(post(ctx, { type: 'master', redemption_id: 'R2', user_id: 'u2' }).success, true)
  assert.equal(post(ctx, { type: 'review', redemption_id: 'R1', rating: 4, tags: [] }).success, true)
  assert.deepEqual({ taken: lock.taken, released: lock.released, held: lock.held }, { taken: 3, released: 3, held: false })
  // Two check-ins land on two different rows.
  assert.equal(sheet.data[1][2], 'R1')
  assert.equal(sheet.data[2][2], 'R2')
})

test('FUNC-16: the one-time layout move keeps holding the lock for the request', async () => {
  const lock = { held: false, taken: 0, released: 0 }
  const header = Array.from({ length: 34 }, (_, i) => `v11 ${i + 1}`)
  const oldRow = Array(34).fill('')
  oldRow[2] = 'R1'
  oldRow[23] = 'active'
  const sheet = lockedSheet([header, oldRow], 34, lock)
  const ctx = await loadMaster(sheet, lock)

  // Migration first, then the review write: both must happen under the same lock.
  assert.equal(post(ctx, { type: 'review', redemption_id: 'R1', rating: 5, tags: [] }).success, true)
  assert.deepEqual({ taken: lock.taken, released: lock.released }, { taken: 1, released: 1 })
  assert.equal(sheet.getMaxColumns(), 18)
  assert.equal(sheet.data[1][12], 5)
})

test('FUNC-16: a busy lock answers success:false so the app retries', async () => {
  const lock = { held: false, taken: 0, released: 0 }
  const sheet = lockedSheet([], 18, lock)
  const ctx = await loadMaster(sheet, lock, { MASTER_LAYOUT: 'v13' })
  ctx.LockService.getScriptLock = () => ({ waitLock() { throw new Error('Lock timeout') }, releaseLock() {} })
  const result = post(ctx, { type: 'master', redemption_id: 'R1', user_id: 'u1' })
  assert.equal(result.success, false)
  assert.equal(sheet.data.length, 0)
})

test('FUNC-16: retention cleanup also takes the lock', async () => {
  const lock = { held: false, taken: 0, released: 0 }
  const sheet = lockedSheet([], 18, lock)
  const ctx = await loadMaster(sheet, lock, { MASTER_LAYOUT: 'v13' })
  ctx.runRetentionCleanup()
  assert.deepEqual({ taken: lock.taken, released: lock.released }, { taken: 1, released: 1 })
})

test('FUNC-16: new Sheet queue rows wait before the retry job may send them', async () => {
  const queue = await readFile('supabase/functions/_shared/sheetQueue.ts', 'utf8')
  assert.match(queue, /FIRST_RETRY_DELAY_MS = 2 \* 60 \* 1000/)
  for (const file of ['checkinSheetSync.ts', 'reviewSheetSync.ts', 'rewardClaimSheetSync.ts']) {
    const source = await readFile(`supabase/functions/_shared/${file}`, 'utf8')
    assert.match(source, /next_attempt_at: firstRetryAt\(\)/, file)
  }
})

test('GDPR-26: a copied v13 sheet in a new script project is not moved again', async () => {
  const lock = { held: false, taken: 0, released: 0 }
  const header = Array.from({ length: 18 }, (_, i) => `H${i + 1}`)
  const row = Array(18).fill('')
  row[2] = 'R1'          // redemption id (v13 column C)
  row[6] = 'user-uuid-1' // user id (v13 column G)
  row[8] = '3/10'        // stamp progress (v13 column I)
  // Google keeps 26+ columns; a copy may have a few empty extra columns.
  const sheet = lockedSheet([header, row], 26, lock)
  const ctx = await loadMaster(sheet, lock) // no MASTER_LAYOUT property: new project

  assert.equal(post(ctx, { type: 'review', redemption_id: 'R1', rating: 4, tags: [] }).success, true)
  assert.equal(sheet.data[0][0], 'H1', 'header labels kept')
  assert.equal(sheet.data[1][2], 'R1')
  assert.equal(sheet.data[1][6], 'user-uuid-1')
  assert.equal(sheet.data[1][8], '3/10')
  assert.equal(sheet.data[1][12], 4)
})
