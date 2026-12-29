import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { CaretLeft, Check, ClockCounterClockwise, X } from '@phosphor-icons/react'
import { logRedemption } from '../lib/redemption'
import { parseCheckinQr } from '../domain/checkinQr'
import ScanPageStampBox from '../features/stampCard/components/ScanPageStampBox'
import { t } from '../lib/language'
import { tNodes } from '../lib/translateNodes'

const QRScanner = lazy(() => import('../components/QRScanner'))

const STATE = {
  SCANNING: 'scanning',
  CONFIRM: 'confirm',
  LOADING: 'loading',
  SUCCESS: 'success',
  ALREADY_CHECKED_IN: 'already-checked-in',
  ERROR: 'error',
}

// A QR opened with the phone camera (or any link) arrives as /scan?t=….
// Audit U5-scan-link-auto-checkin: such a link may have been sent by someone
// else, so it waits for the member to press Check-IN.
function linkedScanFrom(location) {
  if (location.state?.rawValue) return null
  const linkedToken = new URLSearchParams(location.search).get('t')
  return linkedToken ? `${window.location.origin}/scan?t=${encodeURIComponent(linkedToken)}` : null
}

export default function ScanPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [pendingLinkScan, setPendingLinkScan] = useState(() => linkedScanFrom(location))
  const [state, setState] = useState(() => (pendingLinkScan ? STATE.CONFIRM : STATE.SCANNING))
  const [darkMode, setDarkMode] = useState(
    () =>
      typeof document !== 'undefined' &&
      document.documentElement.classList.contains('dark'),
  )
  const [storeName, setStoreName] = useState('')
  const [testMode, setTestMode] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [member, setMember] = useState(null)
  const [scanTime, setScanTime] = useState(null)
  const handlingRef = useRef(false)
  const processedInitialScanRef = useRef(null)

  // Stamp card state
  const [scannedUserId, setScannedUserId] = useState(null)
  const [stampRestaurantId, setStampRestaurantId] = useState(null)
  const [stampCardEnabled, setStampCardEnabled] = useState(false)
  const [stampResult, setStampResult] = useState(null)

  const handleScan = useCallback(async (rawValue) => {
    if (handlingRef.current) return
    handlingRef.current = true

    const checkinQr = parseCheckinQr(rawValue)

    if (!checkinQr) {
      setState(STATE.ERROR)
      setErrorMsg('유효하지 않은 QR 코드입니다. 매장 QR을 스캔해 주세요.')
      handlingRef.current = false
      return
    }

    setState(STATE.LOADING)

    try {
      const result = await logRedemption(checkinQr)

      if (result.success) {
        setTestMode(result.testMode === true)
        setStoreName(result.storeName || t('매장'))
        setMember(result.member || null)
        setScanTime(result.checkedInAt || (result.checkinAlreadyRecorded ? null : new Date()))
        setScannedUserId(result.userId || null)

        // Stamp card logic — runs after logRedemption succeeds
        if (result.stampResult?.enabled && result.stampResult?.restaurantId) {
          setStampRestaurantId(result.stampResult.restaurantId)
          setStampCardEnabled(true)
          setStampResult({
            ...result.stampResult,
            redemptionId: result.redemptionId,
            // New QRs carry no store ID; the server returns the store it found.
            storeId: result.storeId || checkinQr.storeId || null,
          })
        }

        setState(result.checkinAlreadyRecorded === true && result.testMode !== true
          ? STATE.ALREADY_CHECKED_IN
          : STATE.SUCCESS)
      } else {
        setTestMode(result.testMode === true)
        setState(STATE.ERROR)
        setErrorMsg(result.message || '체크인을 기록하지 못했습니다. 다시 시도해 주세요.')
      }
    } catch (err) {
      console.error('handleScan error:', err)
      setTestMode(false)
      setState(STATE.ERROR)
      // Technical details stay in the console / Sentry; members get a plain next step.
      setErrorMsg('인터넷 연결을 확인하고 다시 시도해 주세요.')
    }

    handlingRef.current = false
  }, [])

  useEffect(() => {
    // Drop the token from the address bar so a refresh does not check in again.
    if (new URLSearchParams(location.search).has('t')) {
      navigate('/scan', { replace: true, state: location.state })
    }

    // A QR scanned in the app arrives in the navigation state and checks in at once.
    const rawValue = location.state?.rawValue
    if (!rawValue || processedInitialScanRef.current === rawValue) return

    processedInitialScanRef.current = rawValue
    handleScan(rawValue)
  }, [handleScan, location.search, location.state, navigate])

  const confirmLinkScan = () => {
    const rawValue = pendingLinkScan
    setPendingLinkScan(null)
    if (rawValue) handleScan(rawValue)
  }

  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return undefined

    const syncDarkMode = () => {
      setDarkMode(document.documentElement.classList.contains('dark'))
    }

    const observer = new MutationObserver(syncDarkMode)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })

    syncDarkMode()
    return () => observer.disconnect()
  }, [])

  const reset = () => {
    if (location.state?.returnToMemberScanner) {
      navigate('/member', {
        replace: true,
        state: { reopenQrScanner: Date.now() },
      })
      return
    }

    setState(STATE.SCANNING)
    setStoreName('')
    setTestMode(false)
    setErrorMsg('')
    setMember(null)
    setScanTime(null)
    setScannedUserId(null)
    setStampRestaurantId(null)
    setStampCardEnabled(false)
    setStampResult(null)
  }

  const formatScanTime = (date) => {
    if (!date) return ''
    const d = new Date(date)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    const h = String(d.getHours()).padStart(2, '0')
    const min = String(d.getMinutes()).padStart(2, '0')
    return `${y}-${m}-${day} ${h}:${min}`
  }

  const formatMembershipDate = (dateStr) => {
    if (!dateStr) return 'N/A'
    const d = new Date(dateStr)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
  }

  const formatLastCheckinTime = (date) => {
    const checkedInAt = date ? new Date(date) : null
    if (!checkedInAt || Number.isNaN(checkedInAt.getTime())) return 'Unavailable'
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Amsterdam',
      hour: '2-digit',
      minute: '2-digit',
    }).format(checkedInAt)
  }

  const fullName = member
    ? `${member.first_name || ''} ${member.last_name || ''}`.trim()
    : ''
  const isLoading = state === STATE.LOADING
  const hasResult = [STATE.SUCCESS, STATE.ALREADY_CHECKED_IN, STATE.ERROR].includes(state)
  const loadingBg = darkMode ? '#121212' : '#ffffff'

  return (
    <div
      className="phone-app-shell viewport-height-shell force-light flex flex-col bg-white overflow-hidden"
      style={{
        height: '100dvh',
        backgroundColor: isLoading ? loadingBg : undefined,
      }}
    >
      {/* Always present, so the result is announced when its text appears. */}
      <p role="status" className="sr-only">
        {state === STATE.SUCCESS ? `${testMode ? t('{test} 완료!', { test: 'TEST' }) : t('Check-IN 완료!')} @${storeName}` : ''}
      </p>
      {/* Header – white */}
      <div
        className="bg-white px-2 py-3 flex items-center flex-shrink-0"
        style={{
          paddingTop: 'calc(env(safe-area-inset-top) + 12px)',
          minHeight: 'calc(env(safe-area-inset-top) + 56px)',
          backgroundColor: isLoading ? loadingBg : undefined,
        }}
      >
        {/* This page stays white in dark mode; only its loading screen turns dark. */}
        <button
          onClick={() => navigate('/member')}
          className={`fixed left-[14px] z-10 flex h-11 w-11 items-center justify-center ${isLoading && darkMode ? 'text-[#c7c7cc]' : 'text-[#374151]'}`}
          style={{ top: 'calc(env(safe-area-inset-top) + 6px)' }}
          aria-label={t('뒤로')}
        >
          <CaretLeft size={24} weight="bold" />
        </button>
      </div>

      {/* Body */}
      <div
        className="flex-1 overflow-y-auto flex flex-col items-center bg-white px-4 pb-6 gap-4 relative"
        style={{
          paddingTop: isLoading ? 0 : 12,
          // The result actions bring their own space at the bottom.
          paddingBottom: hasResult ? 0 : undefined,
          justifyContent: isLoading ? 'center' : 'flex-start',
          backgroundColor: isLoading ? loadingBg : undefined,
        }}
      >
        {/* Blinking orange dot – only on success */}
        {state === STATE.SUCCESS && (
          <>
            <style>{`
              @keyframes recordingDot {
                0%   { opacity: 1; }
                50%  { opacity: 1; }
                50.1% { opacity: 0; }
                100% { opacity: 0; }
              }
            `}</style>
            <div
              className="absolute"
              style={{ top: 4, left: 16, zIndex: 10 }}
            >
              <span
                className="scan-recording-dot"
                style={{
                  display: 'inline-block',
                  width: 8,
                  height: 8,
                  borderRadius: 9999,
                  backgroundColor: '#f97316',
                  animation: 'recordingDot 1s step-start infinite',
                }}
              />
            </div>
          </>
        )}

        {state === STATE.SCANNING && (
          <Suspense fallback={null}>
            <QRScanner onScan={handleScan} />
          </Suspense>
        )}

        {state === STATE.LOADING && (
          <div className="flex flex-col items-center gap-4">
            <div
              className="w-12 h-12 border-4 rounded-full animate-spin"
              style={{
                borderColor: darkMode ? '#2c2c2e' : '#e5e7eb',
                borderTopColor: '#f97316',
              }}
            />
            <p className="text-gray-500 text-sm">{t('멤버십 확인 중…')}</p>
          </div>
        )}

        {state === STATE.ALREADY_CHECKED_IN && (
          <section
            className="flex flex-col items-center gap-4 mt-8 text-center max-w-sm w-full"
            role="status"
            aria-live="polite"
          >
            <div className="w-20 h-20 rounded-full bg-orange-50 flex items-center justify-center" aria-hidden="true">
              <ClockCounterClockwise size={40} weight="duotone" className="text-orange-500" />
            </div>
            <h2 className="font-bold text-gray-900 text-xl">Already Checked-IN</h2>
            <p className="text-gray-500 text-sm leading-6">
              You can only check in once per day.
              <br />
              (Last checked in: {formatLastCheckinTime(scanTime)})
            </p>
            <p className="text-gray-500 text-sm">@{storeName}</p>
          </section>
        )}

        {/* Test accounts see the same screen, labelled TEST with a yellow icon. */}
        {state === STATE.SUCCESS && (
          <div className="flex flex-col items-center gap-4 mt-2 text-center max-w-sm w-full">
            <div className={`w-20 h-20 rounded-full flex items-center justify-center ${testMode ? 'bg-amber-100' : 'bg-green-100'}`}>
              <Check size={40} weight="bold" className={testMode ? 'text-amber-500' : 'text-green-600'} aria-hidden="true" />
            </div>

            <h2 className="font-bold text-gray-900 text-xl">
              {testMode ? tNodes('{test} 완료!', { test: <span className="font-extrabold text-red-600">TEST</span> }) : t('Check-IN 완료!')}
            </h2>

            <p className="text-gray-500 text-sm">
              @{storeName}
            </p>

            {/* SEC-63: staff must be able to tell a test scan from a real one. */}
            {testMode && (
              <div role="alert" className="w-full rounded-2xl border-2 border-red-500 bg-red-50 px-4 py-3 text-left">
                <p className="text-sm font-extrabold text-red-600">{t('TEST MODE — 혜택 없음')}</p>
                <p className="mt-0.5 text-xs leading-5 text-red-700">
                  {t('시험용 계정의 체크인입니다. 할인이나 혜택을 제공하지 마세요. No benefit was redeemed.')}
                </p>
              </div>
            )}

            <p className="text-base font-bold text-orange-500">
              {tNodes('이 {proof}을 함께 직원에게 제시해 주세요', {
                proof: <span className="text-orange-600 font-extrabold">{t('화면과 학생증')}</span>,
              })}
            </p>

            {/* Member info card */}
            <div className="w-full mt-4 p-4 bg-white rounded-2xl border-2 border-orange-500 shadow-sm text-left space-y-3">
              <div className="flex justify-between items-center pb-3 border-b border-gray-100">
                <span className="text-xs font-medium text-gray-500">Check-in Time</span>
                <span className="text-sm font-semibold text-gray-900">
                  {formatScanTime(scanTime)}
                </span>
              </div>

              <div className="flex justify-between items-center pb-3 border-b border-gray-100">
                <span className="text-xs font-medium text-gray-500">Full Name</span>
                <span className="text-sm font-semibold text-gray-900">
                  {fullName || 'N/A'}
                </span>
              </div>

              <div className="flex justify-between items-center pb-3 border-b border-gray-100">
                <span className="text-xs font-medium text-gray-500">Student ID</span>
                <span className="text-sm font-semibold text-gray-900">
                  {member?.student_number || 'N/A'}
                </span>
              </div>

              <div className="flex justify-between items-center pb-3 border-b border-gray-100">
                <span className="text-xs font-medium text-gray-500">University</span>
                <span className="text-sm font-semibold text-gray-900">
                  {member?.University || 'N/A'}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-xs font-medium text-gray-500">
                  Membership Valid Until
                </span>
                <span className="text-sm font-semibold text-gray-900">
                  {formatMembershipDate(member?.membership_valid_until)}
                </span>
              </div>
            </div>

            {/* Stamp card box — shown below member card when enabled */}
            {stampCardEnabled && scannedUserId && stampRestaurantId && (
              <ScanPageStampBox
                restaurantId={stampRestaurantId}
                userId={scannedUserId}
                scanResult={stampResult}
                onRewardRedeemed={() => {}}
              />
            )}

          </div>
        )}

        {state === STATE.ERROR && (
          <div role="alert" className="scan-error flex flex-col items-center mt-8 text-center max-w-xs">
            <div className="scan-error-icon flex h-[88px] w-[88px] items-center justify-center rounded-full bg-red-50 dark:bg-red-500/15">
              <X size={44} weight="bold" className="text-red-500" aria-hidden="true" />
            </div>

            <h2 className="mt-5 text-2xl font-bold text-gray-900 dark:text-white">
              {testMode ? 'TEST MODE — SCAN FAILED' : t('체크인 실패')}
            </h2>

            {testMode && (
              <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
                TEST MODE — no benefit was redeemed.
              </p>
            )}

            <p className="mt-2 whitespace-pre-line break-keep text-[15px] leading-relaxed text-gray-500 dark:text-gray-400">{t(errorMsg)}</p>

          </div>
        )}

        {hasResult && (
          <div
            className={`mt-auto flex w-full shrink-0 flex-col gap-4 ${state === STATE.ERROR ? 'scan-error-actions' : ''}`}
            // Part of the page, so it never covers the details staff check. On tall
            // screens it sits where the onboarding screen's "다음" button is.
            style={{ paddingBottom: '90px' }}
          >
            {/* No second check-in, but a ready reward can still be applied here,
                just above 홈으로 돌아가기. */}
            {state === STATE.ALREADY_CHECKED_IN && stampCardEnabled && scannedUserId && stampRestaurantId && (
              <div className="mx-auto w-full max-w-sm">
                <ScanPageStampBox
                  restaurantId={stampRestaurantId}
                  userId={scannedUserId}
                  scanResult={stampResult}
                  onRewardRedeemed={() => {}}
                  onlyWhenBenefitReady
                />
              </div>
            )}
            {state === STATE.ERROR && (
              <button
                onClick={reset}
                className="w-full py-3 bg-orange-500 text-white font-semibold rounded-2xl text-sm hover:bg-orange-600 transition-colors"
              >
                {t('다시 시도하기')}
              </button>
            )}

            <button
              onClick={() => navigate('/member')}
              className="w-full py-3 bg-gray-100 text-gray-600 font-medium rounded-2xl text-sm hover:bg-gray-200 transition-colors"
            >
              {t('홈으로 돌아가기')}
            </button>
          </div>
        )}
      </div>

      {state === STATE.CONFIRM && (
        <div
          className="fixed left-4 right-4 z-20 flex flex-col gap-4"
          style={{ bottom: '90px' }}
        >
          <button
            onClick={confirmLinkScan}
            className="w-full py-3 bg-orange-500 text-white font-semibold rounded-2xl text-sm hover:bg-orange-600 transition-colors"
          >
            Check-IN
          </button>
        </div>
      )}
    </div>
  )
}
