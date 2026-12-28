// SEC-56: short-lived links to note authors' profile photos.
// The notes view no longer exposes storage paths (they contain the author's
// user ID). The app sends the IDs of notes it shows (POST); this function
// returns a signed link only for visible, non-anonymous notes whose author
// still has a photo. The link points back here (GET) and names only the note,
// because a Storage link would show the author's user ID in its path. The path
// is built from the note owner, never from client input.
import { getCorsHeaders, isAllowedCorsOrigin } from '../_shared/cors.js'

import { createClient } from '@supabase/supabase-js'
import { getSupabaseServiceKey } from '../_shared/serviceKey.ts'
import { apiKeyOnlyFetch } from '../_shared/apiKeyOnlyFetch.js'
import { hasVerifiedAppLogin, hasActiveDeviceSession, requireVerifiedLoginResponse } from '../_shared/requireVerifiedLogin.ts'
import { createNotePhotoLink, readNotePhotoLink } from '../_shared/notePhotoLink.js'
import { readJsonBody, RequestBodyTooLargeError } from '../_shared/readJsonBody.js'

const PROFILE_BUCKET = 'profile-images'
const MAX_NOTES = 50
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function parseNoteIds(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > MAX_NOTES) return null
  if (!value.every((id) => typeof id === 'string' && UUID_PATTERN.test(id))) return null
  return [...new Set(value.map((id) => id.toLowerCase()))]
}

function createAdmin(supabaseUrl: string, serviceKey: string) {
  return createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: apiKeyOnlyFetch(serviceKey) },
  })
}

// An <img> cannot send a login, so the signature in the link is the proof. The
// note is looked up again: hiding or deleting it stops the photo at once.
async function servePhoto(req: Request): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
  const notFound = () => new Response(null, { status: 404, headers })
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceKey = getSupabaseServiceKey()
    if (!supabaseUrl || !serviceKey) return new Response(null, { status: 503, headers })
    const noteId = await readNotePhotoLink(new URL(req.url).searchParams, serviceKey)
    if (!noteId) return notFound()

    const admin = createAdmin(supabaseUrl, serviceKey)
    const { data: note, error: noteError } = await admin
      .from('restaurant_notes')
      .select('user_id')
      .eq('id', noteId)
      .is('hidden_at', null)
      .eq('is_anonymous', false)
      .maybeSingle()
    if (noteError) throw new Error('Note lookup failed')
    if (!note?.user_id) return notFound()

    const { data: photo, error: photoError } = await admin.storage
      .from(PROFILE_BUCKET)
      .download(`avatars/${note.user_id}.jpg`)
    if (photoError || !photo) return notFound()
    return new Response(photo, {
      headers: { ...headers, 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3000' },
    })
  } catch (error) {
    console.error('note-author-photos image failed', { errorName: error instanceof Error ? error.name : 'unknown' })
    return new Response(null, { status: 500, headers })
  }
}

Deno.serve(async (req) => {
  if (req.method === 'GET') return servePhoto(req)

  const origin = req.headers.get('origin')
  const configuredOrigins = Deno.env.get('CORS_ALLOWED_ORIGINS') || ''
  const corsHeaders = getCorsHeaders(origin, configuredOrigins)
  const json = (body: Record<string, unknown>, status = 200) => new Response(
    JSON.stringify(body),
    { status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } },
  )

  if (!isAllowedCorsOrigin(origin, configuredOrigins)) return new Response('Origin not allowed', { status: 403 })
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ success: false }, 405)

  try {
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
    if (!token) return json({ success: false }, 401)

    let body: Record<string, unknown> | null
    try {
      body = await readJsonBody(req, 4096) as Record<string, unknown>
    } catch (bodyError) {
      return json({ success: false }, bodyError instanceof RequestBodyTooLargeError ? 413 : 400)
    }
    const noteIds = parseNoteIds(body?.noteIds)
    if (!noteIds) return json({ success: false }, 400)

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceKey = getSupabaseServiceKey()
    if (!supabaseUrl || !serviceKey) {
      console.error('Note author photo service configuration is missing')
      return json({ success: false }, 503)
    }

    const admin = createAdmin(supabaseUrl, serviceKey)

    // Same access as the notes view: verified app login on the current device.
    const { data: userData, error: userError } = await admin.auth.getUser(token)
    const user = userData?.user
    if (userError || !user) return json({ success: false }, 401)
    if (!hasVerifiedAppLogin(token, user.id)) return requireVerifiedLoginResponse(corsHeaders)
    if (!(await hasActiveDeviceSession(admin, user.id, token, { testAccountEmail: user.email }))) {
      return json({ success: false }, 403)
    }

    if (noteIds.length === 0) return json({ success: true, photos: {} })

    const { data: notes, error: notesError } = await admin
      .from('restaurant_notes')
      .select('id, user_id')
      .in('id', noteIds)
      .is('hidden_at', null)
      .eq('is_anonymous', false)
    if (notesError) throw new Error('Note lookup failed')

    const visibleNotes = notes || []
    const ownerIds = [...new Set(visibleNotes.map((note) => String(note.user_id)))]
    if (ownerIds.length === 0) return json({ success: true, photos: {} })

    const { data: owners, error: ownersError } = await admin
      .from('members')
      .select('user_id')
      .in('user_id', ownerIds)
      .not('profile_image_url', 'is', null)
    if (ownersError) throw new Error('Author lookup failed')

    const ownersWithPhoto = new Set((owners || []).map((owner) => String(owner.user_id)))
    const photos: Record<string, string> = {}
    for (const note of visibleNotes) {
      if (!ownersWithPhoto.has(String(note.user_id))) continue
      photos[String(note.id)] = await createNotePhotoLink(supabaseUrl, String(note.id), serviceKey)
    }
    return json({ success: true, photos })
  } catch (error) {
    console.error('note-author-photos failed', { errorName: error instanceof Error ? error.name : 'unknown' })
    return json({ success: false }, 500)
  }
})
