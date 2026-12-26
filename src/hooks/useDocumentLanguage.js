import { useEffect } from 'react'

/**
 * LEG-16: tells screen readers which language the page is in while a page with
 * a language switch is open. The rest of the app is Korean.
 */
export function useDocumentLanguage(language) {
  useEffect(() => {
    document.documentElement.lang = language
    return () => {
      document.documentElement.lang = 'ko'
    }
  }, [language])
}
