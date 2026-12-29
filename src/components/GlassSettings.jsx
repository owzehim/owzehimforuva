import { useEffect, useRef, useState } from 'react'
import { Gear, X } from '@phosphor-icons/react'
import LanguageToggle from './LanguageToggle'
import ThemeToggle from './ThemeToggle'
import { t } from '../lib/language'

/**
 * Settings on the intro screen, before login: a see-through button over the
 * photos that grows into the language and screen mode choices of the settings
 * page. Closes with the same button, a tap outside, or Esc.
 */
export default function GlassSettings() {
  const [open, setOpen] = useState(false)
  const boxRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (event) => {
      if (!boxRef.current?.contains(event.target)) setOpen(false)
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const Icon = open ? X : Gear
  return (
    <div ref={boxRef} className={`glass-settings${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="glass-settings-button"
        onClick={() => setOpen((shown) => !shown)}
        aria-label={t('설정')}
        aria-expanded={open}
        aria-controls="glass-settings-options"
      >
        <Icon size={open ? 18 : 22} aria-hidden="true" />
      </button>
      <div id="glass-settings-options" className="glass-settings-options" inert={!open}>
        <div role="group" aria-label={t('언어')}><LanguageToggle /></div>
        <div role="group" aria-label={t('화면 모드')}><ThemeToggle /></div>
      </div>
    </div>
  )
}
