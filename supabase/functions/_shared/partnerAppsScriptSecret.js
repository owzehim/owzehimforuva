// SEC-58: each partner's Apps Script has its own secret, so one partner who
// reads the value in their sheet's Script Properties cannot write to another
// partner's sheet. Secrets live in public.partnership_private
// (service_role only, created automatically per partnership). A partner sheet
// only receives requests once apps_script_secret_enabled is on; there is no
// shared secret.
export const PARTNER_SECRETS_TABLE = 'partnership_private'

export async function getPartnerAppsScriptSecret(admin, partnershipId) {
  if (typeof partnershipId !== 'string' || !partnershipId) return null
  try {
    const { data, error } = await admin
      .from(PARTNER_SECRETS_TABLE)
      .select('apps_script_secret')
      .eq('partnership_id', partnershipId)
      .eq('apps_script_secret_enabled', true)
      .maybeSingle()
    if (error) {
      console.error('Partner Apps Script secret lookup failed')
      return null
    }
    const secret = data?.apps_script_secret
    return typeof secret === 'string' && secret.length >= 32 ? secret : null
  } catch {
    console.error('Partner Apps Script secret lookup failed')
    return null
  }
}
