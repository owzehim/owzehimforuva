import { createClient } from '@supabase/supabase-js'
import { getCorsHeaders, isAllowedCorsOrigin } from '../_shared/cors.js'
import { apiKeyOnlyFetch } from '../_shared/apiKeyOnlyFetch.js'
import { getSupabaseServiceKey } from '../_shared/serviceKey.ts'
import { hasVerifiedAppLogin, hasActiveDeviceSession } from '../_shared/requireVerifiedLogin.ts'

// Security audit 2026-12-04 (U1): a password change through Supabase Auth
// needs a one-time permission (public.password_change_grants, checked by the
// guard_password_change trigger on auth.users). This function grants it only
// to a session that proved control of the member's email:
//   * a full app login (app_access from the email code + the active device), or
//   * a password-reset link session, for an account that asked for a reset
//     in the last hour.
// A session made with the password alone gets nothing, so it cannot change
// the password and lock the member out.

const GRANT_TTL_MS = 2 * 60 * 1000
const RECOVERY_REQUEST_MAX_AGE_MS = 60 * 60 * 1000

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function readClaims(accessToken: string) {
  try {
    const payload = accessToken.split('.')[1] || ''
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')))
  } catch {
    return null
  }
}

// Same rule as password-reset-return-signal (SEC-61): every sign-in method of
// the session is an email link.
function isEmailLinkSession(accessToken: string) {
  const claims = readClaims(accessToken)
  return Array.isArray(claims?.amr) && claims.amr.length > 0 &&
    claims.amr.every((entry: { method?: unknown }) => ['otp', 'recovery', 'magiclink'].includes(String(entry?.method)))
}

function hasRecentRecoveryRequest(recoverySentAt: unknown, now = Date.now()) {
  const sentAt = Date.parse(String(recoverySentAt || ''))
  return Number.isFinite(sentAt) && sentAt <= now && now - sentAt <= RECOVERY_REQUEST_MAX_AGE_MS
}

function jsonResponse(body: Record<string, unknown>, status: number, corsHeaders: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin')
  const configuredOrigins = Deno.env.get('CORS_ALLOWED_ORIGINS') || ''
  const corsHeaders = getCorsHeaders(origin, configuredOrigins)

  if (!isAllowedCorsOrigin(origin, configuredOrigins)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, corsHeaders)
  }
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders)

  try {
    const accessToken = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') || ''
    if (!accessToken) return jsonResponse({ error: 'Unauthorized' }, 401, corsHeaders)

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceKey = getSupabaseServiceKey()
    if (!supabaseUrl || !serviceKey) return jsonResponse({ error: 'Service unavailable' }, 500, corsHeaders)

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false },
      global: { fetch: apiKeyOnlyFetch(serviceKey) },
    })

    const { data: { user }, error: authError } = await admin.auth.getUser(accessToken)
    if (authError || !user) return jsonResponse({ error: 'Unauthorized' }, 401, corsHeaders)

    const fullAppLogin = hasVerifiedAppLogin(accessToken, user.id) &&
      await hasActiveDeviceSession(admin, user.id, accessToken)
    const resetLink = !fullAppLogin && isEmailLinkSession(accessToken) &&
      hasRecentRecoveryRequest((user as { recovery_sent_at?: string }).recovery_sent_at)
    if (!fullAppLogin && !resetLink) return jsonResponse({ error: 'Forbidden' }, 403, corsHeaders)

    const { data: allowed, error: limitError } = await admin.rpc('consume_edge_rate_limit', {
      p_key_hash: await sha256Hex(`allow-password-change:${user.id}`),
      p_limit: 10,
      p_window_seconds: 3600,
    })
    if (limitError) return jsonResponse({ error: 'Service unavailable' }, 503, corsHeaders)
    if (allowed !== true) return jsonResponse({ error: 'Too many requests' }, 429, corsHeaders)

    const { error } = await admin.from('password_change_grants').upsert(
      { user_id: user.id, expires_at: new Date(Date.now() + GRANT_TTL_MS).toISOString() },
      { onConflict: 'user_id' },
    )
    if (error) throw error
    return jsonResponse({ allowed: true }, 200, corsHeaders)
  } catch (error) {
    console.error('allow-password-change failed:', error instanceof Error ? error.name : 'unknown')
    return jsonResponse({ error: 'Could not allow the password change' }, 500, corsHeaders)
  }
})
