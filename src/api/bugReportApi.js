import { supabase } from '../lib/supabase'
import { describeDevice } from '../domain/bugReport'

/* global __APP_RELEASE__ */
const appVersion = typeof __APP_RELEASE__ === 'string' && __APP_RELEASE__ ? __APP_RELEASE__.slice(0, 12) : null

/** Send a bug report for the signed-in member. Returns true when it was saved. */
export async function submitBugReport({ area, description }) {
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
  const { error } = await supabase.rpc('submit_bug_report', {
    p_area: area,
    p_description: description.trim(),
    p_app_version: appVersion,
    p_device: describeDevice(window.navigator.userAgent, { standalone }) || null,
  })
  return !error
}
