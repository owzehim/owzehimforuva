// ------------------------------------------------------------
// UvA-IN Master Sheet Apps Script
//
// Internal raw live tracker only.
// You may rename header labels and resize columns manually.
// Do not move/reorder columns unless you also update COL below.
//
// v11 (GDPR-14 option A): no names, student numbers, study fields,
// demographics or review comments. Members are identified only by user_id
// (random account code).
//
// v13 (data minimisation, 2026-12-06): keeps only what a feature needs.
// Removed: membership status and dates, anonymisation dates, the 4 review tag
// columns and the item names (Review Items keeps the chosen items in the
// place's words), and the exact time of claims, reviews and audit stamps.
// Retention: a row is deleted once its Scan Date is 12 calendar months old
// (daily trigger, see createDailyRetentionTrigger). A v11 sheet is moved to
// this layout automatically, once (see ensureLayoutV13).
//
// Fixed column map, 1-based:
//
// OPERATIONAL
// A=1  scan_date
// B=2  scan_time          (misuse checks)
// C=3  redemption_id
// D=4  restaurant_id
// E=5  place_name
// F=6  gap_1
//
// MEMBER
// G=7  user_id            random account code (no name)
// H=8  gap_2
//
// REWARDS
// I=9  stamp_card_progress
// J=10 stamp_card_status
// K=11 stamp_card_claimed_at_date
// L=12 gap_3
//
// REVIEW
// M=13 star_rating
// N=14 review_items       chosen items in the place's own words
// O=15 review_submitted_at_date
// P=16 gap_4
//
// AUDIT
// Q=17 created_at_date
// R=18 updated_at_date
// ------------------------------------------------------------

// CHANGE THIS VALUE: the ID from the master spreadsheet's URL.
const MASTER_SPREADSHEET_ID = 'REPLACE_WITH_MASTER_SPREADSHEET_ID';
const SHEET_NAME = 'All Scans';
const SCRIPT_VERSION = 'uvain-master-v13-minimal';
const COLUMN_COUNT = 18;
const ANONYMIZED_VALUE = '---';
const LAYOUT_PROPERTY = 'MASTER_LAYOUT';
const LAYOUT_VERSION = 'v13';
const RETENTION_MONTHS = 12;
const TIME_ZONE = 'Europe/Amsterdam';

const COL = {
  scan_date: 1,
  scan_time: 2,
  redemption_id: 3,
  restaurant_id: 4,
  place_name: 5,
  gap_1: 6,

  user_id: 7,
  gap_2: 8,

  stamp_card_progress: 9,
  stamp_card_status: 10,
  stamp_card_claimed_at_date: 11,
  gap_3: 12,

  star_rating: 13,
  review_items: 14,
  review_submitted_at_date: 15,
  gap_4: 16,

  created_at_date: 17,
  updated_at_date: 18,
};

// Column positions of the v11/v12 layout (34 columns), used only to move old
// rows once. Columns not listed here are dropped.
const V11_COLUMN_COUNT = 34;
const V11_COL = {
  scan_date: 1, scan_time: 2, redemption_id: 3, restaurant_id: 4, place_name: 5,
  user_id: 7,
  stamp_card_progress: 9, stamp_card_status: 10, stamp_card_claimed_at_date: 11,
  star_rating: 14, review_items: 19, review_submitted_at_date: 21,
  created_at_date: 31, updated_at_date: 33,
};

const DEFAULT_HEADERS = [
  'Scan Date',
  'Scan Time',
  'Redemption ID',
  'Restaurant ID',
  'Place Name',
  '',
  'User ID',
  '',
  'Stamp Card Progress',
  'Stamp Card Status',
  'Claimed At [Date]',
  '',
  'Star Rating',
  'Review Items',
  'Review Submitted At [Date]',
  '',
  'Created At [Date]',
  'Updated At [Date]',
];

// After an account is deleted its rows keep only the visit, place, stamp and
// rating values, which can no longer be linked back to the member.
const COLUMNS_TO_CLEAR_ON_ANONYMIZE = [
  COL.scan_time,
  COL.redemption_id,
  COL.stamp_card_claimed_at_date,
  COL.review_submitted_at_date,
  COL.updated_at_date,
];

function doGet() {
  return jsonResponse({
    success: true,
    app: 'uvain-master-sheet',
    version: SCRIPT_VERSION,
    sheet_name: SHEET_NAME,
    column_count: COLUMN_COUNT,
    layout: LAYOUT_VERSION,
    note: 'Header labels may be renamed. Column positions must stay fixed.',
  });
}

function authorizeWebhook(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;

  const expected = PropertiesService.getScriptProperties().getProperty('MASTER_APPS_SCRIPT_SECRET');
  const supplied = typeof data.__uvain_shared_secret === 'string' ? data.__uvain_shared_secret : '';
  if (!expected || expected.length < 32 || !supplied || supplied.length !== expected.length) return false;

  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) {
    mismatch |= expected.charCodeAt(i) ^ supplied.charCodeAt(i);
  }

  if (mismatch !== 0) return false;
  delete data.__uvain_shared_secret;
  return true;
}

// FUNC-16: every write to the sheet runs under one script lock, like the
// partner script. Two check-ins at once (or a direct send and the retry job)
// otherwise both picked "last row + 1" and one row overwrote the other while
// both reported success. If the lock is not free within 30 s, waitLock throws,
// the request answers success:false and the app's retry queue sends it again.
function withScriptLock(work) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    return work();
  } finally {
    lock.releaseLock();
  }
}

function doPost(e) {
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!authorizeWebhook(data)) {
      return jsonResponse({ success: false, error: 'Unauthorized' });
    }
    return withScriptLock(() => handleAuthorizedPost(data));
  } catch (err) {
    return jsonResponse({
      success: false,
      version: SCRIPT_VERSION,
      error: err && err.message ? err.message : String(err),
    });
  }
}

// Runs only while doPost holds the script lock.
function handleAuthorizedPost(data) {
  const sheet = getMasterSheet();
  ensureLayoutV13(sheet);
  ensureMinimumHeader(sheet);

  if (data.type === 'master') {
    upsertMasterScan(sheet, buildMasterValues(data, new Date()));
    return jsonResponse({ success: true, version: SCRIPT_VERSION, action: 'master_written' });
  }

  if (data.type === 'review') {
    updateReview(sheet, data);
    return jsonResponse({ success: true, version: SCRIPT_VERSION, action: 'review_updated' });
  }

  if (data.type === 'stamp_claim') {
    updateStampClaim(sheet, data);
    return jsonResponse({ success: true, version: SCRIPT_VERSION, action: 'stamp_claim_updated' });
  }

  if (data.type === 'privacy_anonymize') {
    anonymizeRowsForUser(sheet, data.user_id);
    return jsonResponse({ success: true, version: SCRIPT_VERSION, action: 'privacy_anonymized' });
  }

  throw new Error('Unknown request type: ' + data.type);
}

function setupMasterSheetHeaders() {
  const sheet = getMasterSheet();
  ensureColumnCount(sheet);
  sheet.getRange(1, 1, 1, COLUMN_COUNT).setValues([DEFAULT_HEADERS]);
  sheet.setFrozenRows(1);
  PropertiesService.getScriptProperties().setProperty(LAYOUT_PROPERTY, LAYOUT_VERSION);
}

function setupMasterSheetAndClearRows() {
  const sheet = getMasterSheet();
  sheet.clearContents();
  setupMasterSheetHeaders();
}

function ensureColumnCount(sheet) {
  const missing = COLUMN_COUNT - sheet.getMaxColumns();
  if (missing > 0) sheet.insertColumnsAfter(sheet.getMaxColumns(), missing);
}

// Moves a sheet in the v11/v12 layout (34 columns) to the v13 layout, once.
// Runs by itself on the first request after v13 is deployed, or run it from
// the editor (migrateMasterSheetToV13). The removed columns are deleted, not
// hidden. Header labels are reset to the v13 defaults.
//
// A sheet is recognised by its content, not only by the MASTER_LAYOUT
// property, so a copy of the file in a new script project (GDPR-26) is never
// moved twice: v13 has nothing after column 18.
//
// Callers hold the script lock (doPost, runRetentionCleanup,
// migrateMasterSheetToV13), so this must not take or release it itself.
function ensureLayoutV13(sheet) {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty(LAYOUT_PROPERTY) === LAYOUT_VERSION) return;

  const lastRow = sheet.getLastRow();
  const width = sheet.getMaxColumns();
  // A sheet with a header row only (any old layout) has nothing to move:
  // it simply gets the v13 header. Only data rows decide the old layout.
  const used = lastRow > 1 && width > COLUMN_COUNT
    ? usedWidth(sheet.getRange(1, 1, lastRow, width).getValues())
    : Math.min(width, COLUMN_COUNT);

  if (used > V11_COLUMN_COUNT) {
    throw new Error('Master sheet has more than 34 columns. Deploy v12.1 first to move it to v11, then v13.');
  }

  if (lastRow > 1 && used > COLUMN_COUNT) {
    const oldWidth = Math.min(width, V11_COLUMN_COUNT);
    const oldRows = sheet.getRange(2, 1, lastRow - 1, oldWidth).getValues();
    const newRows = oldRows.map(old => {
      const row = blankRow();
      Object.keys(V11_COL).forEach(key => {
        const oldValue = old[V11_COL[key] - 1];
        row[COL[key] - 1] = oldValue === undefined ? '' : oldValue;
      });
      return row;
    });
    sheet.getRange(1, 1, lastRow, oldWidth).clearContent();
    sheet.getRange(1, 1, 1, COLUMN_COUNT).setValues([DEFAULT_HEADERS]);
    sheet.setFrozenRows(1);
    sheet.getRange(2, 1, newRows.length, COLUMN_COUNT).setValues(newRows);
    console.log(JSON.stringify({ action: 'master_layout_v13', rows_moved: newRows.length }));
  } else if (lastRow <= 1) {
    ensureColumnCount(sheet);
    sheet.getRange(1, 1, 1, sheet.getMaxColumns()).clearContent();
    sheet.getRange(1, 1, 1, COLUMN_COUNT).setValues([DEFAULT_HEADERS]);
    sheet.setFrozenRows(1);
  } else {
    console.log(JSON.stringify({ action: 'master_layout_v13_detected' }));
  }

  const extra = sheet.getMaxColumns() - COLUMN_COUNT;
  if (extra > 0) sheet.deleteColumns(COLUMN_COUNT + 1, extra);
  props.setProperty(LAYOUT_PROPERTY, LAYOUT_VERSION);
}

// Number of columns that hold any value in the given rows.
function usedWidth(rows) {
  let used = 0;
  rows.forEach(row => {
    for (let c = row.length; c > used; c--) {
      if (String(row[c - 1]).trim() !== '') {
        used = c;
        break;
      }
    }
  });
  return used;
}

// Run once from the Apps Script editor right after deploying v13 (or let the
// first request do it). Safe to run again: it does nothing once migrated.
function migrateMasterSheetToV13() {
  withScriptLock(() => ensureLayoutV13(getMasterSheet()));
  return 'Master sheet layout: ' + LAYOUT_VERSION;
}

function buildMasterValues(data, now) {
  const values = blankRow();

  values[COL.scan_date - 1] = value(data.date) || formatDate(now);
  values[COL.scan_time - 1] = value(data.time) || formatTime(now);
  values[COL.redemption_id - 1] = value(data.redemption_id);
  values[COL.restaurant_id - 1] = value(data.restaurant_id) || value(data.store_id);
  values[COL.place_name - 1] = value(data.place_name) || value(data.store_name);

  values[COL.user_id - 1] = value(data.user_id);

  values[COL.stamp_card_progress - 1] = value(data.stamp_card_progress) || value(data.stamp_progress);
  values[COL.stamp_card_status - 1] = value(data.stamp_card_status) || value(data.stamp_status);

  if (isClaimed(data.stamp_card_claimed_after_scan)) {
    values[COL.stamp_card_claimed_at_date - 1] = formatDate(now);
  }

  values[COL.created_at_date - 1] = formatDate(now);
  values[COL.updated_at_date - 1] = formatDate(now);

  return values;
}

// Values written later by a review or a reward claim. A scan resync sends
// none of them and must not erase them.
const KEEP_ON_RESYNC = [
  COL.stamp_card_claimed_at_date,
  COL.star_rating,
  COL.review_items,
  COL.review_submitted_at_date,
  COL.created_at_date,
];

function upsertMasterScan(sheet, values) {
  const redemptionId = values[COL.redemption_id - 1];
  const existingRow = findRowByColumnValue(sheet, COL.redemption_id, redemptionId);
  const targetRow = existingRow === -1 ? Math.max(sheet.getLastRow() + 1, 2) : existingRow;

  if (existingRow !== -1) {
    const current = sheet.getRange(targetRow, 1, 1, COLUMN_COUNT).getValues()[0];
    KEEP_ON_RESYNC.forEach(col => {
      if (current[col - 1] !== '' && current[col - 1] !== null) values[col - 1] = current[col - 1];
    });
  }

  sheet.getRange(targetRow, 1, 1, COLUMN_COUNT).setValues([values]);
}

function updateReview(sheet, data) {
  const row = findRequiredRowByRedemptionId(sheet, data.redemption_id, 'review');
  const now = new Date();

  sheet.getRange(row, COL.star_rating).setValue(value(data.rating));
  // The chosen items in the place's own 멤버 평가 names. An old app version
  // that sends no names leaves the cell as it was.
  if (typeof data.tag_labels === 'string') {
    sheet.getRange(row, COL.review_items).setValue(safeText(data.tag_labels, 200));
  }
  sheet.getRange(row, COL.review_submitted_at_date).setValue(value(data.review_submitted_at_date) || formatDate(now));
  sheet.getRange(row, COL.updated_at_date).setValue(formatDate(now));
}

function updateStampClaim(sheet, data) {
  const row = findRequiredRowByRedemptionId(sheet, data.redemption_id, 'stamp_claim');
  const now = new Date();

  if (value(data.stamp_card_progress) || value(data.stamp_progress)) {
    sheet.getRange(row, COL.stamp_card_progress).setValue(value(data.stamp_card_progress) || value(data.stamp_progress));
  }

  sheet.getRange(row, COL.stamp_card_status).setValue(value(data.stamp_status) || 'claimed');
  sheet.getRange(row, COL.stamp_card_claimed_at_date).setValue(value(data.claimed_at_date) || formatDate(now));
  sheet.getRange(row, COL.updated_at_date).setValue(formatDate(now));
}

function runRetentionCleanup() {
  return withScriptLock(() => runRetentionCleanupLocked());
}

// Deletes rows once their Scan Date is at least 12 calendar months old (the
// same rule as the partner sheets). Rows with a blank or unrecognised date are
// kept for manual review.
function runRetentionCleanupLocked() {
  const sheet = getMasterSheet();
  ensureLayoutV13(sheet);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { deleted_rows: 0, skipped_rows: 0 };

  const today = parseSheetDate(new Date());
  const firstDayOfCutoffMonth = new Date(today.getFullYear(), today.getMonth() - RETENTION_MONTHS, 1);
  const lastDayOfCutoffMonth = new Date(
    firstDayOfCutoffMonth.getFullYear(), firstDayOfCutoffMonth.getMonth() + 1, 0,
  ).getDate();
  const cutoff = new Date(
    firstDayOfCutoffMonth.getFullYear(),
    firstDayOfCutoffMonth.getMonth(),
    Math.min(today.getDate(), lastDayOfCutoffMonth),
  );

  const dates = sheet.getRange(2, COL.scan_date, lastRow - 1, 1).getValues();
  const expiredRows = [];
  let skippedRows = 0;
  dates.forEach((cell, index) => {
    const raw = cell[0];
    if (raw === '' || raw === null) return;
    const scanDate = parseSheetDate(raw);
    if (!scanDate) {
      skippedRows++;
      return;
    }
    if (scanDate <= cutoff) expiredRows.push(index + 2);
  });

  // Delete bottom-up in contiguous blocks so row numbers stay valid.
  let deletedRows = 0;
  let blockStart = null;
  let blockCount = 0;
  for (let i = expiredRows.length - 1; i >= 0; i--) {
    const row = expiredRows[i];
    if (blockStart !== null && row === blockStart - 1) {
      blockStart = row;
      blockCount++;
      continue;
    }
    if (blockStart !== null) {
      sheet.deleteRows(blockStart, blockCount);
      deletedRows += blockCount;
    }
    blockStart = row;
    blockCount = 1;
  }
  if (blockStart !== null) {
    sheet.deleteRows(blockStart, blockCount);
    deletedRows += blockCount;
  }

  console.log(JSON.stringify({ action: 'master_retention_cleanup', deleted_rows: deletedRows, skipped_rows: skippedRows }));
  return { deleted_rows: deletedRows, skipped_rows: skippedRows };
}

function anonymizeRowsForUser(sheet, userId) {
  if (!userId) throw new Error('user_id is required for privacy_anonymize');

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;

  const values = sheet.getRange(2, COL.user_id, lastRow - 1, 1).getValues();
  const target = String(userId);

  values.forEach((row, index) => {
    if (String(row[0]) === target) anonymizeMasterRow(sheet, index + 2);
  });
}

function anonymizeMasterRow(sheet, row) {
  sheet.getRange(row, COL.user_id).setValue(ANONYMIZED_VALUE);
  COLUMNS_TO_CLEAR_ON_ANONYMIZE.forEach(col => {
    sheet.getRange(row, col).clearContent();
  });
}

function createDailyRetentionTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(trigger => trigger.getHandlerFunction() === 'runRetentionCleanup')
    .forEach(trigger => ScriptApp.deleteTrigger(trigger));

  ScriptApp.newTrigger('runRetentionCleanup')
    .timeBased()
    .everyDays(1)
    .atHour(3)
    .inTimezone(TIME_ZONE)
    .create();
}

function ensureMinimumHeader(sheet) {
  if (sheet.getLastRow() > 0) return;
  setupMasterSheetHeaders();
}

function findRequiredRowByRedemptionId(sheet, redemptionId, label) {
  const row = findRowByColumnValue(sheet, COL.redemption_id, redemptionId);
  if (row === -1) {
    throw new Error(label + ' row not found for redemption_id: ' + redemptionId);
  }
  return row;
}

function findRowByColumnValue(sheet, column, targetValue) {
  if (!targetValue) return -1;

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return -1;

  const values = sheet.getRange(2, column, lastRow - 1, 1).getValues();
  const target = String(targetValue);

  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]) === target) return i + 2;
  }

  return -1;
}

// Sheet dates are written as dd/MM/yyyy; Google may also return a Date.
function parseSheetDate(input) {
  if (input instanceof Date && !isNaN(input.getTime())) {
    const parts = Utilities.formatDate(input, TIME_ZONE, 'yyyy-MM-dd').split('-').map(Number);
    return makeValidatedLocalDate(parts[0], parts[1], parts[2]);
  }
  const text = String(input || '').trim();
  let match = text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (match) return makeValidatedLocalDate(Number(match[3]), Number(match[2]), Number(match[1]));
  match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) return makeValidatedLocalDate(Number(match[1]), Number(match[2]), Number(match[3]));
  return null;
}

function makeValidatedLocalDate(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const parsed = new Date(year, month - 1, day);
  if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) return null;
  return parsed;
}

function getMasterSheet() {
  const ss = SpreadsheetApp.openById(MASTER_SPREADSHEET_ID);
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  return sheet;
}

function blankRow() {
  return Array(COLUMN_COUNT).fill('');
}

function formatDate(date) {
  return Utilities.formatDate(date, TIME_ZONE, 'dd/MM/yyyy');
}

function formatTime(date) {
  return Utilities.formatDate(date, TIME_ZONE, 'HH:mm');
}

// Text from the app is never treated as a formula.
function safeText(input, maxLength) {
  const text = String(input === null || input === undefined ? '' : input).slice(0, maxLength);
  return /^[\s﻿]*[=+\-@]/.test(text) ? "'" + text : text;
}

function isClaimed(input) {
  return input === true || input === 1 || input === '1' || input === 'true' || input === 'Yes';
}

function value(input) {
  return input === null || input === undefined ? '' : input;
}

function jsonResponse(body) {
  return ContentService
    .createTextOutput(JSON.stringify(body))
    .setMimeType(ContentService.MimeType.JSON);
}
