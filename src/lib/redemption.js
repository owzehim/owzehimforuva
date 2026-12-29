import { supabase } from './supabase'
import { hasKorean } from '../domain/auth/authRules'

const SERVER_ERROR_MESSAGE = '서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'

/**
 * Records a check-in. New store QRs send `checkinToken`; old ones `storeId`.
 * @param {{ checkinToken?: string, storeId?: string }} checkin
 */
export async function logRedemption({ checkinToken, storeId }) {
  try {
    const { data: { session }, error: authError } = await supabase.auth.getSession()

    if (authError || !session) {
      return { success: false, message: '로그인이 필요합니다.' }
    }

    const { data, error } = await supabase.functions.invoke('log-redemption', {
      body: checkinToken ? { checkinToken } : { storeId },
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
    })

    if (error) {
      console.error('Edge function error:', error)
      let testMode = false
      let message = SERVER_ERROR_MESSAGE
      try {
        const errorBody = await error.context?.clone?.().json()
        testMode = errorBody?.testMode === true
        if (hasKorean(errorBody?.message) && errorBody.message !== '서버 오류가 발생했습니다.') message = errorBody.message
      } catch {
        // Non-JSON and transport errors do not establish test-account status.
      }
      return { success: false, testMode, message }
    }

    return data

  } catch (err) {
    console.error('logRedemption error:', err)
    return { success: false, message: '오류가 발생했습니다. 다시 시도해 주세요.' }
  }
}
