import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const RETRY_DELAY_MS = 1500
// Last board per place, shown at once while the current one is fetched.
const boardCache = new Map()

/**
 * PERF-17: loads one place's 낙서장 when its card opens. Returns null until it
 * is there (the card then shows the empty paper).
 */
export function useScrapBoard(placeId, enabled) {
  const [loaded, setLoaded] = useState(null)

  useEffect(() => {
    if (!placeId || !enabled) return undefined
    let active = true
    let retryTimer = null

    const load = async (canRetry) => {
      const { data, error } = await supabase
        .from('restaurants')
        .select('scrap_board')
        .eq('id', placeId)
        .maybeSingle()
      if (!active) return
      if (error) {
        console.warn('Failed to load the scrap board:', error.message)
        if (canRetry) retryTimer = window.setTimeout(() => load(false), RETRY_DELAY_MS)
        return
      }
      const board = data?.scrap_board ?? null
      boardCache.set(placeId, board)
      setLoaded({ placeId, board })
    }

    void load(true)
    return () => {
      active = false
      window.clearTimeout(retryTimer)
    }
  }, [placeId, enabled])

  if (!placeId || !enabled) return null
  return loaded?.placeId === placeId ? loaded.board : boardCache.get(placeId) ?? null
}
