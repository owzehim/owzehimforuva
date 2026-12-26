// PERF-04: shared retry-queue handling for Google Sheets rows. All rows live in
// public.sheet_queue; `kind` says what they are ('checkin', 'review',
// 'reward_claim'), and queue_key keeps one row per check-in (or reward) and Sheet.
import type { SheetSendResult } from './appsScriptPost.ts'
import { nextAttemptDelayMs, REWARD_CLAIM_ALERT_ATTEMPTS, SHEET_RETRY_MAX_ATTEMPTS } from './rewardClaimPayload.js'

export const SHEET_RETRY_ALERT_ATTEMPTS = REWARD_CLAIM_ALERT_ATTEMPTS
export const SHEET_QUEUE_TABLE = 'sheet_queue'
export type SheetQueueKind = 'checkin' | 'review' | 'reward_claim'

type QueueRow = { id: number, attempts: number, redemption_id?: number | string, target?: string }

// FUNC-16: a new row is sent right away by the request that queued it. The
// retry job may pick it up only after this delay, so the direct send and a
// retry never write the same Sheet row at the same moment.
export const FIRST_RETRY_DELAY_MS = 2 * 60 * 1000

// FUNC-14: a retry run reserves a row for this long while it sends it.
const RETRY_LEASE_MS = 2 * 60 * 1000

/** next_attempt_at for a newly queued row. */
export function firstRetryAt(now = Date.now()) {
  return new Date(now + FIRST_RETRY_DELAY_MS).toISOString()
}

/**
 * A review or stamp-claim update whose check-in row is not in the Sheet. If the
 * check-in row is no longer waiting to be written, an admin deleted it on
 * purpose: give up instead of retrying every day. The app never writes it back.
 * If the check-in row is still queued, keep retrying until it is written.
 */
async function sheetRowWasDeleted(admin: any, table: string, row: QueueRow, result: SheetSendResult) {
  if (result.errorCode !== 'row_missing' || row.redemption_id == null || !row.target) return false
  const { count, error } = await admin
    .from(table)
    .select('id', { count: 'exact', head: true })
    .eq('kind', 'checkin')
    .eq('redemption_id', row.redemption_id)
    .eq('target', row.target)
  return !error && count === 0
}

/** Remove a row once the Sheet confirmed it (or it must not be sent); otherwise back off. */
export async function settleSheetQueueRow(admin: any, table: string, row: QueueRow, result: SheetSendResult) {
  if (result.ok || result.skipped || result.drop || await sheetRowWasDeleted(admin, table, row, result)) {
    const { error } = await admin.from(table).delete().eq('id', row.id)
    if (error) console.error(`${table} row could not be cleared`)
    return true
  }
  const attempts = (row.attempts || 0) + 1
  const { error } = await admin.from(table).update({
    attempts,
    next_attempt_at: new Date(Date.now() + nextAttemptDelayMs(attempts)).toISOString(),
    last_error: String(result.errorCode || 'unknown').slice(0, 60),
    // FUNC-14: final state. The row stays for an admin to look at; setting
    // gave_up_at to NULL and attempts to 0 makes the job try it again.
    ...(attempts >= SHEET_RETRY_MAX_ATTEMPTS ? { gave_up_at: new Date().toISOString() } : {}),
  }).eq('id', row.id)
  if (error) console.error(`${table} row could not be updated`)
  return false
}

/** Send every row of this batch, never throwing; failures stay queued. */
export function sendSheetQueueRows<T extends QueueRow>(
  admin: any,
  table: string,
  rows: T[],
  send: (row: T) => Promise<SheetSendResult>,
) {
  return Promise.all(rows.map(async (row) => {
    try {
      await settleSheetQueueRow(admin, table, row, await send(row))
    } catch {
      console.error(`${table} Sheet write failed; it stays queued`)
    }
  })).then(() => undefined)
}

/**
 * FUNC-14: reserve one due row by moving its next attempt. Only one of two
 * overlapping runs gets the row back, so a Sheet row is never sent twice at once.
 */
async function reserveQueueRow(admin: any, table: string, row: QueueRow) {
  const now = Date.now()
  const { data, error } = await admin
    .from(table)
    .update({ next_attempt_at: new Date(now + RETRY_LEASE_MS).toISOString() })
    .eq('id', row.id)
    .is('gave_up_at', null)
    .lte('next_attempt_at', new Date(now).toISOString())
    .select('id')
  if (error) throw new Error(`${table} row could not be reserved`)
  return (data || []).length === 1
}

/** Re-send due rows of one kind. Used by the sheet retry job. */
export async function retryDueSheetQueueRows<T extends QueueRow>(
  admin: any,
  table: string,
  kind: SheetQueueKind,
  columns: string,
  send: (row: T) => Promise<SheetSendResult>,
  { limit = 50, deadline = Number.POSITIVE_INFINITY }: { limit?: number, deadline?: number } = {},
) {
  const { data, error } = await admin
    .from(table)
    .select(columns)
    .eq('kind', kind)
    .is('gave_up_at', null)
    .lte('next_attempt_at', new Date().toISOString())
    .order('next_attempt_at', { ascending: true })
    .limit(limit)
  if (error) throw new Error(`${table} (${kind}) lookup failed`)

  let synced = 0
  let failed = 0
  for (const row of (data || []) as T[]) {
    // Stay inside the caller's time budget; the rest waits for the next run.
    if (Date.now() >= deadline) break
    if (!await reserveQueueRow(admin, table, row)) continue
    const result: SheetSendResult = await send(row).catch(() => ({ ok: false, errorCode: 'unexpected' }))
    const cleared = await settleSheetQueueRow(admin, table, row, result)
    if (cleared) synced += 1
    else failed += 1
  }

  const { count: stuck, error: stuckError } = await admin
    .from(table)
    .select('id', { count: 'exact', head: true })
    .eq('kind', kind)
    .is('gave_up_at', null)
    .gte('attempts', SHEET_RETRY_ALERT_ATTEMPTS)
  if (stuckError) throw new Error(`${table} (${kind}) count failed`)

  const { count: gaveUp, error: gaveUpError } = await admin
    .from(table)
    .select('id', { count: 'exact', head: true })
    .eq('kind', kind)
    .not('gave_up_at', 'is', null)
  if (gaveUpError) throw new Error(`${table} (${kind}) count failed`)

  return { attempted: synced + failed, synced, failed, stuck: stuck || 0, gaveUp: gaveUp || 0 }
}
