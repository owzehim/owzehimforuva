import { createClient } from '@supabase/supabase-js'
import { apiKeyOnlyFetch } from './apiKeyOnlyFetch'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // Email links are read only by emailLinkSupabase on /email-confirmed, so
    // a session in a URL never replaces the stored app login (audit U3).
    detectSessionInUrl: false,
  },
  global: { fetch: apiKeyOnlyFetch(supabasePublishableKey) },
})
