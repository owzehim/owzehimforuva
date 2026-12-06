import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

// A tiny in-memory stand-in for a Google Sheet, enough for the review paths.
function fakeSheet(rows, maxColumns) {
  const data = rows.map((row) => [...row])
  let maxCols = maxColumns
  const cell = (r, c) => {
    if (c > maxCols) throw new Error(`column ${c} is out of bounds (max ${maxCols})`)
    while (data.length < r) data.push([])
    return data[r - 1][c - 1] ?? ''
  }
  const sheet = {
    data,
    getMaxColumns: () => maxCols,
    insertColumnsAfter: (_after, count) => { maxCols += count },
    getLastRow: () => data.length,
    setFrozenRows: () => {},
    clearContents: () => { data.length = 0 },
    getRange: (row, col, numRows = 1, numCols = 1) => ({
      getValues: () => Array.from({ length: numRows }, (_, i) => Array.from({ length: numCols }, (_, j) => cell(row + i, col + j))),
      setValues: (values) => values.forEach((line, i) => line.forEach((v, j) => {
        cell(row + i, col + j)
        data[row + i - 1][col + j - 1] = v
      })),
      setValue: (v) => {
        cell(row, col)
        data[row - 1][col - 1] = v
      },
      clearContent: () => {
        for (let i = 0; i < numRows; i++) {
          for (let j = 0; j < numCols; j++) {
            if (data[row + i - 1]) data[row + i - 1][col + j - 1] = ''
          }
        }
      },
    }),
    deleteColumns: (start, count) => {
      data.forEach((line) => line.splice(start - 1, count))
      maxCols -= count
    },
    deleteRows: (start, count) => { data.splice(start - 1, count) },
  }
  return sheet
}

async function loadScript(file, sheet, properties = {}) {
  const code = await readFile(file, 'utf8')
  const store = { MASTER_APPS_SCRIPT_SECRET: 'x'.repeat(40), PARTNER_APPS_SCRIPT_SECRET: 'x'.repeat(40), ...properties }
  const context = {
    SpreadsheetApp: {
      openById: () => ({ getSheetByName: () => sheet }),
      getActiveSpreadsheet: () => ({ getSheetByName: () => sheet }),
    },
    Utilities: { formatDate: () => '10/11/2026' },
    ContentService: { createTextOutput: (t) => ({ setMimeType: () => t }), MimeType: { JSON: 'json' } },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key) => (key in store ? store[key] : 'x'.repeat(40)),
        setProperty: (key, value) => { store[key] = value },
      }),
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, hasLock: () => false, releaseLock() {} }) },
    console,
  }
  vm.createContext(context)
  vm.runInContext(code, context)
  return context
}

const post = (ctx, body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ __uvain_shared_secret: 'x'.repeat(40), ...body }) } }))

// Real date formatting for the retention tests (the default stub returns one date).
const pad = (n) => String(n).padStart(2, '0')
const realUtilities = {
  formatDate: (date, _tz, pattern) => pattern === 'yyyy-MM-dd'
    ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    : pattern === 'HH:mm' ? `${pad(date.getHours())}:${pad(date.getMinutes())}`
      : `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`,
}
const ddmmyyyy = (date) => realUtilities.formatDate(date, '', 'dd/MM/yyyy')
const monthsAgo = (months, days = 0) => {
  const d = new Date()
  d.setMonth(d.getMonth() - months)
  d.setDate(d.getDate() - days)
  return d
}

test('master sheet v13: moves a v11 sheet once and drops the removed columns', async () => {
  const header = Array.from({ length: 34 }, (_, i) => `v11 header ${i + 1}`)
  const oldRow = Array(34).fill('')
  oldRow[0] = '09/11/2026'          // scan date
  oldRow[1] = '14:05'               // scan time
  oldRow[2] = 'R1'                  // redemption id
  oldRow[4] = 'Cafe'                // place
  oldRow[6] = 'user-uuid-1'         // user_id
  oldRow[8] = '3/10'                // stamp progress
  oldRow[11] = '12:34'              // claimed at time (removed)
  oldRow[13] = 4                    // star rating
  oldRow[14] = 1                    // great food flag (removed)
  oldRow[18] = '커피 맛'             // review items
  oldRow[19] = 'Item names A / B'   // item names (removed)
  oldRow[20] = '09/11/2026'         // review submitted date
  oldRow[21] = '18:45'              // review submitted time (removed)
  oldRow[23] = 'active'             // account status (removed)
  oldRow[24] = '2027-08-31'         // membership valid until (removed)
  oldRow[25] = '01/01/2026'         // membership ended at (removed)
  oldRow[30] = '09/11/2026'         // created at date
  oldRow[31] = '14:05:30'           // created at time (removed)
  oldRow[32] = '10/11/2026'         // updated at date
  const sheet = fakeSheet([header, oldRow], 34)
  const ctx = await loadScript('scripts/apps-script/master-sheet.gs', sheet)

  // The first request moves the sheet, then does its own work.
  const result = post(ctx, {
    type: 'review', redemption_id: 'R1', rating: 5, tags: ['GREAT_FOOD', 'NICE_ATMOSPHERE'], comment: 'ignored',
    criteria: ['커피 맛', '공부하기 좋아요', '와이파이', '=가성비'], tag_labels: '=커피 맛, 와이파이',
  })
  assert.equal(result.success, true, result.error)
  assert.equal(sheet.getMaxColumns(), 18)
  assert.deepEqual(sheet.data[0], [
    'Scan Date', 'Scan Time', 'Redemption ID', 'Restaurant ID', 'Place Name', '', 'User ID', '',
    'Stamp Card Progress', 'Stamp Card Status', 'Claimed At [Date]', '', 'Star Rating', 'Review Items',
    'Review Submitted At [Date]', '', 'Created At [Date]', 'Updated At [Date]',
  ])
  const row = sheet.data[1]
  assert.equal(row[0], '09/11/2026')
  assert.equal(row[1], '14:05')
  assert.equal(row[2], 'R1')
  assert.equal(row[6], 'user-uuid-1')
  assert.equal(row[8], '3/10')
  assert.equal(row[12], 5)
  assert.equal(row[13], "'=커피 맛, 와이파이", 'formula-looking text is escaped')
  assert.equal(row[16], '09/11/2026', 'created date is kept')
  const text = JSON.stringify(sheet.data)
  for (const removed of ['12:34', 'Item names', '18:45', 'active', '2027-08-31', '01/01/2026', '14:05:30', 'ignored']) {
    assert.ok(!text.includes(removed), `${removed} must not be in the sheet`)
  }

  // Runs only once: a later scan resync keeps the review values.
  assert.equal(post(ctx, { type: 'master', redemption_id: 'R1', user_id: 'user-uuid-1', first_name: 'Kim' }).success, true)
  assert.equal(sheet.getMaxColumns(), 18)
  assert.equal(sheet.data[1][12], 5)
  assert.equal(sheet.data[1][13], "'=커피 맛, 와이파이")
  assert.equal(sheet.data[1][16], '09/11/2026')
  assert.ok(!JSON.stringify(sheet.data).includes('Kim'))

  // An old app version (no item names) leaves Review Items alone.
  assert.equal(post(ctx, { type: 'review', redemption_id: 'R1', rating: 3, tags: [] }).success, true)
  assert.equal(sheet.data[1][13], "'=커피 맛, 와이파이")

  // Account deletion: the member's rows lose the account code and every
  // value that could link the row back to them.
  assert.equal(post(ctx, { type: 'privacy_anonymize', user_id: 'user-uuid-1' }).success, true)
  assert.equal(sheet.data[1][6], '---')
  for (const index of [1, 2, 10, 14, 17]) assert.equal(sheet.data[1][index], '', `column ${index + 1} cleared`)
  assert.equal(sheet.data[1][12], 3, 'the rating itself stays')
})

test('master sheet v13: an empty sheet gets the v13 headers', async () => {
  const sheet = fakeSheet([], 26)
  const ctx = await loadScript('scripts/apps-script/master-sheet.gs', sheet)
  assert.equal(post(ctx, { type: 'master', redemption_id: 'R2', user_id: 'u2' }).success, true)
  assert.equal(sheet.getMaxColumns(), 18)
  assert.equal(sheet.data[0][0], 'Scan Date')
  assert.equal(sheet.data[1][2], 'R2')
  assert.equal(sheet.data[1][6], 'u2')
})

test('master sheet v13: refuses a pre-v11 (47-column) sheet instead of scrambling it', async () => {
  const header = Array.from({ length: 47 }, (_, i) => `Old ${i + 1}`)
  const sheet = fakeSheet([header, Array(47).fill('x')], 47)
  const ctx = await loadScript('scripts/apps-script/master-sheet.gs', sheet)
  const result = post(ctx, { type: 'master', redemption_id: 'R3', user_id: 'u3' })
  assert.equal(result.success, false)
  assert.match(result.error, /Deploy v12\.1 first/)
  assert.equal(sheet.getMaxColumns(), 47)
})

test('master sheet v13: a header-only old sheet (45 columns, no data) is reset, not refused', async () => {
  // The DEV Master still had the pre-v11 45-column header and no rows.
  const header = Array.from({ length: 45 }, (_, i) => `Old ${i + 1}`)
  header[7] = 'First Name'
  const sheet = fakeSheet([header], 45)
  const ctx = await loadScript('scripts/apps-script/master-sheet.gs', sheet)
  assert.equal(post(ctx, { type: 'master', redemption_id: 'R4', user_id: 'u4' }).success, true)
  assert.equal(sheet.getMaxColumns(), 18)
  assert.equal(sheet.data[0][0], 'Scan Date')
  assert.ok(!sheet.data[0].includes('First Name'), 'old header labels are gone')
  assert.equal(sheet.data[1][2], 'R4')
})

test('master sheet v13: deletes rows 12 months after the scan date', async () => {
  const header = Array(18).fill('h')
  const old = Array(18).fill(''); old[0] = ddmmyyyy(monthsAgo(12, 1)); old[2] = 'OLD'
  const recent = Array(18).fill(''); recent[0] = ddmmyyyy(monthsAgo(11)); recent[2] = 'RECENT'
  const blank = Array(18).fill(''); blank[2] = 'NO-DATE'
  const sheet = fakeSheet([header, old, recent, blank], 18)
  const ctx = await loadScript('scripts/apps-script/master-sheet.gs', sheet, { MASTER_LAYOUT: 'v13' })
  ctx.Utilities = realUtilities
  const result = ctx.runRetentionCleanup()
  assert.equal(result.deleted_rows, 1)
  assert.deepEqual(sheet.data.slice(1).map((row) => row[2]), ['RECENT', 'NO-DATE'])
})

test('partner sheet: labels the 4 tag columns with the place names', async () => {
  const header = ['Scan Date', 'Redemption ID', '', '', '', '', '', '', '', '', '', '', '', '', 'Created At [Date]', 'Updated At [Date]']
  const sheet = fakeSheet([header], 16)
  const code = (await readFile('scripts/apps-script/partner-owner.gs', 'utf8'))
    .replace("const PARTNERSHIP_ID = 'REPLACE_WITH_PARTNERSHIP_ID';", "const PARTNERSHIP_ID = 'P1';")
  const { writeFile, rm, mkdtemp } = await import('node:fs/promises')
  const { tmpdir } = await import('node:os')
  const dir = await mkdtemp(`${tmpdir()}/partner-gs-`)
  const file = `${dir}/partner-owner.gs`
  await writeFile(file, code)
  try {
    const ctx = await loadScript(file, sheet)
    const result = post(ctx, {
      type: 'review', partnership_id: 'P1', redemption_id: 'R9', rating: 4, tags: ['GOOD_VALUE'],
      criteria: ['커피 맛', '공부하기 좋아요', '와이파이', '가성비'], tag_labels: '가성비', date: '08/11/2026',
    })
    assert.equal(result.success, true, result.error)
    assert.deepEqual(sheet.data[0].slice(8, 12), ['커피 맛', '공부하기 좋아요', '와이파이', '가성비'])
    assert.equal(sheet.data[1][11], 1)
    // A review that arrives before its check-in row uses the visit date.
    assert.equal(sheet.data[1][0], '08/11/2026')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('partner sheet v13: no review date or audit dates, old values deleted once', async () => {
  const header = ['Scan Date', 'Redemption ID', '', 'Stamp Card Progress', 'Stamp Card Status', 'Claimed At [Date]', '', '', '', '', '', '', 'Review Submitted At', '', 'Created At [Date]', 'Updated At [Date]']
  const oldRow = ['07/11/2026', 'R1', '', '2/10', '', '', '', 5, 1, '', '', '', '09/11/2026', '', '07/11/2026', '09/11/2026']
  const sheet = fakeSheet([header, oldRow], 16)
  const code = (await readFile('scripts/apps-script/partner-owner.gs', 'utf8'))
    .replace("const PARTNERSHIP_ID = 'REPLACE_WITH_PARTNERSHIP_ID';", "const PARTNERSHIP_ID = 'P1';")
  const { writeFile, rm, mkdtemp } = await import('node:fs/promises')
  const { tmpdir } = await import('node:os')
  const dir = await mkdtemp(`${tmpdir()}/partner-gs-`)
  const file = `${dir}/partner-owner.gs`
  await writeFile(file, code)
  try {
    const ctx = await loadScript(file, sheet)
    assert.equal(post(ctx, { type: 'review', partnership_id: 'P1', redemption_id: 'R1', rating: 3, tags: [] }).success, true)
    assert.equal(sheet.getMaxColumns(), 12)
    assert.deepEqual(sheet.data[1], ['07/11/2026', 'R1', '', '2/10', '', '', '', 3, '', '', '', ''])
    assert.ok(!JSON.stringify(sheet.data).includes('09/11/2026'), 'the review and update dates are gone')

    // A scan resync keeps the review and writes no audit dates.
    assert.equal(post(ctx, { type: 'store', partnership_id: 'P1', redemption_id: 'R1', date: '07/11/2026', stamp_progress: '3/10' }).success, true)
    assert.deepEqual(sheet.data[1], ['07/11/2026', 'R1', '', '3/10', '', '', '', 3, '', '', '', ''])

    // A review for a row that is not there yet, sent without a visit date,
    // is retried later instead of being written with today's date.
    const missing = post(ctx, { type: 'review', partnership_id: 'P1', redemption_id: 'R2', rating: 4, tags: [] })
    assert.equal(missing.success, false)
    assert.match(missing.error, /row not found for redemption_id: R2/)
    assert.equal(sheet.data.length, 2)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
