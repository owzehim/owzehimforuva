import { useEffect } from 'react'
import { getLanguage } from '../lib/language'

/**
 * LEG-16: tells screen readers which language the page is in while a page with
 * its own language switch is open; after that it is the app language again.
 */
export function useDocumentLanguage(language) {
  useEffect(() => {
    document.documentElement.lang = language
    return () => {
      document.documentElement.lang = getLanguage()
    }
  }, [language])
}
