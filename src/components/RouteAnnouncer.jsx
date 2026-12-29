import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { focusHeading } from '../lib/focusHeading'
import { t, useLanguage } from '../lib/language'

const APP_TITLE = 'UvA-IN 멤버십'

// Browser tab / screen reader page names. Paths not listed keep the app name.
const ROUTE_TITLES = {
  '/login': '로그인',
  '/register': '회원가입',
  '/reset-password': '비밀번호 재설정',
  '/email-confirmed': '이메일 인증',
  '/settings': '설정',
  '/settings/password': '비밀번호 변경',
  '/scan': 'Check-IN',
  '/admin': '관리자 패널',
  '/legal': '이용약관 · 개인정보 처리방침',
  '/legal-consent': '약관 동의',
  '/licenses': '오픈소스 라이선스',
  '/report-content': '콘텐츠 신고',
}

const HEADING_WAIT_MS = 100
const HEADING_TRIES = 15

/** Names each page and, after a page change, continues from its heading. */
export default function RouteAnnouncer() {
  const { pathname } = useLocation()
  const language = useLanguage()
  const previousPath = useRef(pathname)

  useEffect(() => {
    const name = ROUTE_TITLES[pathname]
    const title = name ? `${t(name)} | ${t(APP_TITLE)}` : t(APP_TITLE)
    // Without the no-break marks t() adds: some phones draw them as a box in titles.
    document.title = title.replaceAll('\u2060', '')
  }, [pathname, language])

  useEffect(() => {
    if (previousPath.current === pathname) return undefined
    previousPath.current = pathname

    // Pages load on demand, so their heading can appear a moment later. Focus
    // the page itself placed (for example a login field) is left alone.
    let tries = 0
    let timer = null
    const settle = () => {
      const active = document.activeElement
      if (active && active !== document.body) return
      tries += 1
      if (focusHeading() || tries >= HEADING_TRIES) return
      timer = window.setTimeout(settle, HEADING_WAIT_MS)
    }
    timer = window.setTimeout(settle, HEADING_WAIT_MS)
    return () => window.clearTimeout(timer)
  }, [pathname])

  return null
}
