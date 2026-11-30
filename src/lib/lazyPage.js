import { lazy } from 'react'
import { loadWithRecovery } from './staleVersionRecovery.js'

/**
 * PERF-01: React.lazy for a page, with one recovery step. After a new deploy
 * the old version may ask for a page file that no longer exists; switch to
 * the newest version once and reload instead of showing the error screen
 * (see staleVersionRecovery.js).
 */
export function lazyPage(load) {
  return lazy(() => loadWithRecovery(load))
}
