import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
// Before the first render: layout classes must not follow the on-screen keyboard.
import './lib/stableViewport.js'
import App from './App.jsx'
import AppErrorBoundary from './components/AppErrorBoundary.jsx'
import FeedbackProvider from './components/feedback/FeedbackProvider.jsx'
import { initErrorMonitoring } from './lib/errorMonitoring.js'
import { markBrowserInvalidFields } from './lib/fieldShake.js'
import { markUpdateReady, registerUpdateCheck } from './lib/appUpdate.js'
import { createStartupUpdateWindow, switchToWaitingVersionOnStart } from './lib/startupUpdate.js'

function renderApp() {
  markBrowserInvalidFields()
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <AppErrorBoundary>
        <FeedbackProvider>
          <App />
        </FeedbackProvider>
      </AppErrorBoundary>
    </StrictMode>,
  )

  // OPS-05: Sentry loads in the background on deployed previews (and on
  // production once approved); it never loads in local development.
  initErrorMonitoring()
}

function startServiceWorker() {
  // Updates download quietly. A start of the app (opened again or reloaded)
  // switches to the newest version (src/lib/startupUpdate.js). Later in a
  // session the UpdatePrompt sheet (OPS-17) asks first: a member who is busy
  // is never reloaded without tapping 업데이트.
  const applyIfStillStarting = createStartupUpdateWindow()
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      const apply = () => updateSW(true)
      if (applyIfStillStarting(apply)) return
      if (typeof markUpdateReady === 'function') markUpdateReady(apply)
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return

      const checkForUpdates = () => registration.update().catch((error) => {
        console.warn('Service worker update check failed:', error)
      })
      checkForUpdates()
      // The legal consent screen may ask for the newest version right away.
      if (typeof registerUpdateCheck === 'function') registerUpdateCheck(() => registration.update())

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          checkForUpdates()
        }
      })

      setInterval(checkForUpdates, 60 * 60 * 1000)
    },
    onRegisterError(error) {
      console.error('Service worker registration failed:', error)
    },
  })
}

if ('serviceWorker' in navigator) {
  // Before the first screen: a version that is already waiting takes over now.
  switchToWaitingVersionOnStart().then((reloading) => {
    if (reloading) return
    startServiceWorker()
    renderApp()
  })
} else {
  renderApp()
}
