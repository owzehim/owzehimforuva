import { createClient } from '@supabase/supabase-js'
import { apiKeyOnlyFetch } from './apiKeyOnlyFetch'
import { shouldAutoDetectSessionInUrl } from '../domain/auth/authUrl'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

// Security audit 2026-12-04 (U3): the /email-confirmed page reads the
// email-link session from the URL with this separate client. The session is
// kept in memory only, under its own storage key, so a link opened in this
// browser never replaces or signs out the member's stored app login.
export const emailLinkSupabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: shouldAutoDetectSessionInUrl(
      typeof window === 'undefined' ? '/' : window.location.pathname,
      typeof window === 'undefined' ? '' : window.location.search,
      typeof window === 'undefined' ? '' : window.location.hash,
    ),
    flowType: 'implicit',
    storageKey: 'uvain-email-link-auth',
  },
  global: { fetch: apiKeyOnlyFetch(supabasePublishableKey) },
})
