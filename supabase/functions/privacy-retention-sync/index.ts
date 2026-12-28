import { getCorsHeaders, isAllowedCorsOrigin } from '../_shared/cors.js'
import { createClient } from '@supabase/supabase-js'
import { getSupabaseServiceKey } from '../_shared/serviceKey.ts'
import { apiKeyOnlyFetch } from '../_shared/apiKeyOnlyFetch.js'
import { withAppsScriptSecret } from '../_shared/appsScriptAuth.js'
import { constantTimeSecretEquals } from '../_shared/constantTimeSecret.js'
import { getMasterPrivacyEndpoint } from '../_shared/masterPrivacyEndpoint.ts'
import { retryPendingEmailCleanup } from '../_shared/finalizePendingEmail.js'
import { retryRewardClaimSheetRows } from '../_shared/rewardClaimSheetSync.ts'
import { retryCheckinSheetRows } from '../_shared/checkinSheetSync.ts'
import { retryReviewSheetRows } from '../_shared/reviewSheetSync.ts'

// Keep the whole run well inside the workflow's 120 s limit (FUNC-08).
const SHEET_REQUEST_TIMEOUT_MS = 8_000
const SHEET_STEP_BUDGET_MS = 60_000

async function anonymizeMasterSheet(url: string, userId: string) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(SHEET_REQUEST_TIMEOUT_MS),
    body: JSON.stringify(withAppsScriptSecret(
      { type: 'privacy_anonymize', user_id: userId },
      Deno.env.get('MASTER_APPS_SCRIPT_SECRET'),
    )),
  })
  const body = await response.json().catch(() => null)
  if (!response.ok || body?.success !== true) throw new Error('Master sheet did not confirm anonymization')
}

async function clearAuthPersonalMetadata(admin: any, userId: string) {
  const { error } = await admin.auth.admin.updateUserById(userId, {
    user_metadata: {
      first_name: null,
      last_name: null,
      first_name_korean: null,
      last_name_korean: null,
      name: null,
      registration: null,
      registration_accepted_at: null,
    },
  })
  if (error && error.status !== 404) throw new Error('Auth metadata cleanup failed')
}

async function deleteAuthAccount(admin: any, userId: string) {
  const { error: imageError } = await admin.storage
    .from('profile-images')
    .remove([`avatars/${userId}.jpg`])
  if (imageError) throw new Error('Profile image cleanup failed')

  const { error: reporterReportsError } = await admin
    .from('restaurant_note_reports')
    .update({ reporter_id: null, reporter_name: null, reporter_email: null })
    .eq('reporter_id', userId)
  if (reporterReportsError) throw new Error('Reporter identity cleanup failed')

  const { error: authorReportsError } = await admin
    .from('restaurant_note_reports')
    .update({ content_author_id: null, content_author_email: null, content_author_name_snapshot: null })
    .eq('content_author_id', userId)
  if (authorReportsError) throw new Error('Reported author identity cleanup failed')

  const { error } = await admin.auth.admin.deleteUser(userId)
  if (error && error.status !== 404) throw new Error('Auth account deletion failed')
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin')
  const configuredOrigins = Deno.env.get('CORS_ALLOWED_ORIGINS') || ''
  const corsHeaders = getCorsHeaders(origin, configuredOrigins)
  if (!isAllowedCorsOrigin(origin, configuredOrigins)) return new Response('Origin not allowed', { status: 403 })
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // SEC-64: re-sending Sheet rows has its own secret, so that GitHub job does
    // not hold the one that can delete member data. Neither opens the other.
    const requestBody = await req.json().catch(() => null)
    const isSheetRetry = requestBody?.task === 'sheet_retry'
    const expectedSecret = Deno.env.get(isSheetRetry ? 'SHEET_RETRY_SECRET' : 'RETENTION_JOB_SECRET')
    const suppliedSecret = req.headers.get('x-retention-secret')

    if (!await constantTimeSecretEquals(expectedSecret, suppliedSecret)) {
      return new Response(
        JSON.stringify({ success: false, message: 'Unauthorized retention job request' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceKey = getSupabaseServiceKey()
    if (!supabaseUrl || !serviceKey) {
      return new Response(
        JSON.stringify({
          success: false,
          message: '개인정보 보존 작업을 처리하지 못했습니다.',
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const admin: any = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false },
      global: { fetch: apiKeyOnlyFetch(serviceKey) },
    })

    // PERF-04 / FUNC-14: the 15-minute job only re-sends queued check-in,
    // review and reward Sheet rows.
    if (isSheetRetry) {
      // Each Sheet call can take up to 8 s; stay well inside the workflow's
      // 120 s limit (check-ins first, since a review needs its check-in row,
      // then reviews, then rewards). Leftovers wait 15 minutes.
      const startedAt = Date.now()
      const checkins = await retryCheckinSheetRows(admin, { limit: 20, deadline: startedAt + 35_000 })
      const reviews = await retryReviewSheetRows(admin, { limit: 20, deadline: startedAt + 65_000 })
      const rewards = await retryRewardClaimSheetRows(admin, { limit: 20, deadline: startedAt + 95_000 })
      const success = checkins.stuck === 0 && reviews.stuck === 0 && rewards.stuck === 0
      return new Response(
        JSON.stringify({
          success,
          task: 'sheet_retry',
          attempted_count: checkins.attempted + reviews.attempted + rewards.attempted,
          synced_count: checkins.synced + reviews.synced + rewards.synced,
          failed_count: checkins.failed + reviews.failed + rewards.failed,
          stuck_count: checkins.stuck + reviews.stuck + rewards.stuck,
          checkin_stuck_count: checkins.stuck,
          review_stuck_count: reviews.stuck,
          reward_stuck_count: rewards.stuck,
          gave_up_count: checkins.gaveUp + reviews.gaveUp + rewards.gaveUp,
        }),
        { status: success ? 200 : 207, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    let pendingEmailCleanup = { completed: 0, failed: 0 }
    try {
      pendingEmailCleanup = await retryPendingEmailCleanup(admin)
    } catch {
      console.error('Pending email cleanup retry lookup failed')
      pendingEmailCleanup.failed = 1
    }

    const { data: expiredSignups, error: expiredSignupsError } = await admin.rpc(
      'find_expired_signup_auth_users',
      { p_batch_size: 100 },
    )
    if (expiredSignupsError) {
      console.error('Expired signup lookup failed')
      return new Response(
        JSON.stringify({ success: false, message: '만료된 가입 계정 정리를 처리하지 못했습니다.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    let expiredSignupDeletedCount = 0
    let expiredSignupFailedCount = 0
    for (const row of Array.isArray(expiredSignups) ? expiredSignups : []) {
      const userId = row?.user_id
      if (typeof userId !== 'string') continue
      try {
        await deleteAuthAccount(admin, userId)
        expiredSignupDeletedCount += 1
      } catch {
        console.error('Expired signup cleanup failed')
        expiredSignupFailedCount += 1
      }
    }

    const { data: cleanedPendingEmailMappings, error: pendingEmailCleanupError } = await admin.rpc(
      'cleanup_orphaned_pending_email_changes',
    )
    if (pendingEmailCleanupError) {
      console.error('Orphaned pending email cleanup failed')
      expiredSignupFailedCount += 1
    }

    // GDPR-27: admin "reviewed" marks for the Check-IN review are kept 90 days.
    const { error: checkinReviewCleanupError } = await admin.rpc('cleanup_old_checkin_review_decisions')
    if (checkinReviewCleanupError) {
      console.error('Check-IN review mark cleanup failed')
      expiredSignupFailedCount += 1
    }

    // GDPR-25: records of administrator changes are kept 12 months.
    const { data: expiredAuditCount, error: auditCleanupError } = await admin.rpc('cleanup_old_admin_action_audit')
    if (auditCleanupError) {
      console.error('Admin action record cleanup failed')
      expiredSignupFailedCount += 1
    }

    // Bug reports: 90 days after review, at the latest after 12 months.
    const { data: expiredBugReportCount, error: bugReportCleanupError } = await admin.rpc('cleanup_old_bug_reports')
    if (bugReportCleanupError) {
      console.error('Bug report cleanup failed')
      expiredSignupFailedCount += 1
    }

    const { data: newlyQueued, error: queueError } = await admin.rpc('queue_expired_member_anonymizations')

    if (queueError) {
      console.error('Retention RPC failed')
      return new Response(
        JSON.stringify({ success: false, message: '개인정보 보존 작업을 처리하지 못했습니다.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const { data: queuedUsers, error: claimError } = await admin.rpc(
      'claim_privacy_retention_batch',
      { p_batch_size: 50 },
    )
    if (claimError) {
      console.error('Privacy sync queue claim failed')
      return new Response(
        JSON.stringify({ success: false, message: '개인정보 보존 작업을 처리하지 못했습니다.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const users = Array.isArray(queuedUsers) ? queuedUsers : []
    const sheetUsers = users.filter((row) => row?.sync_master_sheet !== false)
    let masterUrl: string | null = null
    if (sheetUsers.length > 0) {
      try {
        masterUrl = await getMasterPrivacyEndpoint(admin)
      } catch {
        // FUNC-08: a missing or ambiguous Master URL only defers the Sheet
        // step. Database cleanup below still runs and the Sheet entries stay
        // queued (the run reports success: false so the workflow alerts).
        console.error('Master sheet configuration lookup failed; Sheet step deferred')
      }
    }
    let syncedCount = 0
    let deletedAuthAccountCount = 0
    let failedCount = 0
    const sheetStepDeadline = Date.now() + SHEET_STEP_BUDGET_MS

    for (const row of users) {
      const userId = typeof row === 'string' ? row : row?.anonymized_user_id || row?.user_id
      if (!userId) continue
      const hasExplicitSheetSync = typeof row === 'object' &&
        typeof row?.sync_master_sheet === 'boolean'
      // Older DB versions returned only delete_auth_user. There, false meant
      // an expired member (sync Master first, then delete); true meant an
      // unverified/inactive signup with no Master Sheet row.
      const deleteAuthUser = typeof row === 'object' &&
        (row?.delete_auth_user === true ||
          (!hasExplicitSheetSync && row?.delete_auth_user === false))
      const syncMasterSheet = hasExplicitSheetSync
        ? row.sync_master_sheet
        : typeof row !== 'object' || row?.delete_auth_user !== true

      // 1. Database and Auth first (FUNC-08). finish_privacy_retention_database
      //    removes the queue entry, or keeps it as a Sheet-only entry when the
      //    Master Sheet still has to be anonymized.
      try {
        if (deleteAuthUser) {
          await deleteAuthAccount(admin, userId)
          deletedAuthAccountCount += 1
        } else {
          await clearAuthPersonalMetadata(admin, userId)
        }
        const { data: finished, error: finishError } = await admin.rpc('finish_privacy_retention_database', {
          p_user_id: userId,
        })
        if (finishError || finished !== true) throw new Error('Privacy database cleanup failed')
      } catch {
        console.error('Privacy queue cleanup failed')
        failedCount += 1
        await admin.rpc('complete_privacy_sheet_sync', {
          p_user_id: userId,
          p_success: false,
        })
        continue
      }

      if (!syncMasterSheet) continue

      // 2. Master Sheet. On failure the Sheet-only entry stays queued for the
      //    next daily run; nothing else waits on it.
      try {
        if (!masterUrl) throw new Error('Master sheet endpoint is not configured')
        if (Date.now() > sheetStepDeadline) throw new Error('Sheet step time budget used up')
        await anonymizeMasterSheet(masterUrl, userId)
        const { data: completed, error: completionError } = await admin.rpc('complete_privacy_sheet_sync', {
          p_user_id: userId,
          p_success: true,
        })
        if (completionError || completed !== true) throw new Error('Privacy queue acknowledgement failed')
        syncedCount += 1
      } catch {
        console.error('Master sheet anonymization deferred to next run')
        failedCount += 1
        await admin.rpc('complete_privacy_sheet_sync', {
          p_user_id: userId,
          p_success: false,
        })
      }
    }

    // Use a calendar-year cutoff for the agreed 12-month retention period.
    const retentionNow = new Date()
    const retentionYear = retentionNow.getUTCFullYear() - 1
    const retentionMonth = retentionNow.getUTCMonth()
    const retentionDay = Math.min(
      retentionNow.getUTCDate(),
      new Date(Date.UTC(retentionYear, retentionMonth + 1, 0)).getUTCDate(),
    )
    const retentionCutoff = new Date(Date.UTC(
      retentionYear,
      retentionMonth,
      retentionDay,
      retentionNow.getUTCHours(),
      retentionNow.getUTCMinutes(),
      retentionNow.getUTCSeconds(),
      retentionNow.getUTCMilliseconds(),
    )).toISOString()

    let retentionFailedCount = 0
    const rewardRetentionNow = new Date().toISOString()
    const { count: expiredPartnerRewardsCount, error: rewardRetentionError } = await admin
      .from('stamp_card_rewards')
      .delete({ count: 'exact' })
      .lte('delete_after', rewardRetentionNow)
    if (rewardRetentionError) {
      console.error('Expired partner reward cleanup failed')
      retentionFailedCount += 1
    }
    // OPS-11: stamp history archived by an admin reset is kept 12 months.
    let expiredStampArchiveCount = 0
    for (const table of ['stamp_card_visits_archive', 'stamp_card_rewards_archive']) {
      const { count, error: archiveRetentionError } = await admin
        .from(table)
        .delete({ count: 'exact' })
        .lte('delete_after', rewardRetentionNow)
      if (archiveRetentionError) {
        console.error('Stamp archive retention cleanup failed')
        retentionFailedCount += 1
      } else {
        expiredStampArchiveCount += Number(count) || 0
      }
    }
    const { count: expiredHiddenNoteCount, error: hiddenNoteRetentionError } = await admin
      .from('restaurant_notes')
      .delete({ count: 'exact' })
      .lt('hidden_at', retentionCutoff)
    if (hiddenNoteRetentionError) {
      console.error('Hidden note retention cleanup failed')
      retentionFailedCount += 1
    }

    const { count: expiredReportCount, error: reportRetentionError } = await admin
      .from('restaurant_note_reports')
      .delete({ count: 'exact' })
      .eq('status', 'resolved')
      .lt('reviewed_at', retentionCutoff)
    if (reportRetentionError) {
      console.error('Resolved content report retention cleanup failed')
      retentionFailedCount += 1
    }

    const { data: overdueData, error: overdueError } = await admin.rpc('count_overdue_member_retention')
    if (overdueError) {
      console.error('Overdue retention count failed')
      return new Response(
        JSON.stringify({ success: false, message: '개인정보 보존 작업 결과를 확인하지 못했습니다.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const { count: pendingQueueCount, error: pendingQueueError } = await admin
      .from('privacy_sheet_sync_queue')
      .select('user_id', { count: 'exact', head: true })
    if (pendingQueueError) {
      console.error('Privacy retention queue count failed')
      return new Response(
        JSON.stringify({ success: false, message: '개인정보 보존 작업 결과를 확인하지 못했습니다.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    // FUNC-11: entries that failed 7+ times need a person to look at them.
    const { count: stalledQueueCount, error: stalledQueueError } = await admin
      .from('privacy_sheet_sync_queue')
      .select('user_id', { count: 'exact', head: true })
      .gte('attempts', 7)
    if (stalledQueueError) console.error('Stalled privacy queue count failed')

    const overdueRecordCount = Number(overdueData) || 0
    const remainingQueueCount = Number(pendingQueueCount) || 0
    const success = failedCount === 0 && expiredSignupFailedCount === 0 && pendingEmailCleanup.failed === 0 &&
      retentionFailedCount === 0 && overdueRecordCount === 0 && remainingQueueCount === 0

    return new Response(
      JSON.stringify({
        success,
        newly_queued_count: Number(newlyQueued) || 0,
        attempted_count: users.length,
        pending_email_cleanup_completed_count: pendingEmailCleanup.completed,
        pending_email_cleanup_failed_count: pendingEmailCleanup.failed,
        expired_signup_accounts_deleted_count: expiredSignupDeletedCount,
        expired_signup_accounts_failed_count: expiredSignupFailedCount,
        orphaned_pending_email_mappings_deleted_count: Number(cleanedPendingEmailMappings) || 0,
        expired_partner_rewards_deleted_count: Number(expiredPartnerRewardsCount) || 0,
        expired_stamp_archive_records_deleted_count: expiredStampArchiveCount,
        sheet_synced_count: syncedCount,
        auth_accounts_deleted_count: deletedAuthAccountCount,
        expired_hidden_notes_deleted_count: Number(expiredHiddenNoteCount) || 0,
        expired_content_report_records_deleted_count: Number(expiredReportCount) || 0,
        expired_admin_action_records_deleted_count: Number(expiredAuditCount) || 0,
        expired_bug_reports_deleted_count: Number(expiredBugReportCount) || 0,
        retention_cleanup_failed_count: retentionFailedCount,
        sheet_failed_count: failedCount,
        overdue_record_count: overdueRecordCount,
        pending_sync_count: remainingQueueCount,
        stalled_sync_count: Number(stalledQueueCount) || 0,
        historical_archive_updated: false,
      }),
      {
        status: success ? 200 : 207,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    )
  } catch {
    console.error('privacy-retention-sync fatal error')
    return new Response(
      JSON.stringify({
        success: false,
        message: '개인정보 보존 작업을 처리하지 못했습니다.',
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
})
