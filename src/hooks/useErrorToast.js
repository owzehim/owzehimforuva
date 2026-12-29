import { useCallback, useEffect, useRef } from 'react'
import { useFeedback } from '../components/feedback/feedbackContext.js'

/**
 * General errors (too many attempts, no connection, server problems) as the
 * app's error toast. Returns a setter used like setError: text shows it, ''
 * takes it away. It also goes away with the screen it belongs to.
 * An error about one box stays next to that box instead.
 */
export function useErrorToast() {
  const { toast } = useFeedback()
  const shownId = useRef(null)

  const setError = useCallback((text, options) => {
    if (shownId.current) toast.dismiss(shownId.current)
    shownId.current = text ? toast.error(text, options) : null
  }, [toast])

  useEffect(() => () => {
    if (shownId.current) toast.dismiss(shownId.current)
    shownId.current = null
  }, [toast])

  return setError
}
