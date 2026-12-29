import { useEffect, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { VideoCameraSlash } from '@phosphor-icons/react'
import { t } from '../lib/language'

const QR_BOX_SIZE = 176
const QR_BOX_FRAME_RATIO = 0.64
const QR_BOX_SCAN_RATIO = 0.72

// html5-qrcode sets the camera video's onabort/onerror to handlers that
// throw. Stopping the scanner (leaving /scan) aborts the video, so that throw
// became an uncaught error in Sentry (160860482). Clear them before stopping.
function silenceScannerVideo(scannerId) {
  const video = document.querySelector(`#${scannerId} video`)
  if (!video) return
  video.onabort = null
  video.onerror = null
}

export default function QRScanner({ onScan, darkMode = false }) {
  const scannerRef = useRef(null)
  const scannedRef = useRef(false)
  const onScanRef = useRef(onScan)
  const [cameraPermissionDenied, setCameraPermissionDenied] = useState(false)
  const [qrBoxSize, setQrBoxSize] = useState(QR_BOX_SIZE)

  useEffect(() => {
    onScanRef.current = onScan
  }, [onScan])

  useEffect(() => {
    const scannerId = 'qr-scanner-container'
    let isMounted = true
    let stopRequested = false

    async function startScanner() {
      let scanner
      try {
        scanner = new Html5Qrcode(scannerId, { verbose: false })
        scannerRef.current = scanner

        await scanner.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: (viewfinderWidth, viewfinderHeight) => {
              const size = Math.round(
                Math.min(
                  Math.min(viewfinderWidth, viewfinderHeight) * QR_BOX_SCAN_RATIO,
                  QR_BOX_SIZE,
                ),
              )
              if (isMounted) setQrBoxSize(size)
              return { width: size, height: size }
            },
            aspectRatio: 1.0,
          },
          (decodedText) => {
            if (!isMounted || scannedRef.current) return
            scannedRef.current = true
            onScanRef.current(decodedText)
            setTimeout(() => {
              scannedRef.current = false
            }, 2000)
          },
          () => {},
        )

        if (stopRequested) {
          silenceScannerVideo(scannerId)
          try {
            await scanner.stop()
          } catch (err) {
            console.warn('QR scanner late-stop error:', err?.message)
          }
        }
      } catch (err) {
        console.error('QR scanner start error:', err)
        // Browsers use inconsistent errors for denied, blocked, or unavailable
        // cameras. All of them need the same helpful membership-card fallback.
        setCameraPermissionDenied(true)
      }
    }

    startScanner()

    return () => {
      isMounted = false
      stopRequested = true
      silenceScannerVideo(scannerId)
      const scanner = scannerRef.current
      if (scanner) {
        try {
          const stopResult = scanner.stop()
          if (stopResult?.catch) {
            stopResult.catch((err) =>
              console.warn('QR scanner stop error:', err?.message),
            )
          }
        } catch (err) {
          console.warn('QR scanner stop threw:', err?.message)
        }
        scannerRef.current = null
      }
    }
  }, [])

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <style>{`
        #qr-scanner-container #qr-shaded-region {
          border-width: 0 !important;
        }
        #qr-scanner-container video {
          border-radius: 12px;
        }
        #qr-scanner-container #qr-shaded-region + div,
        #qr-scanner-container [id^="qr-code-full-region"] > div:last-child {
          border: none !important;
        }
        #qr-shaded-region {
          border: none !important;
          box-shadow: 0 0 0 9999px rgba(246, 244, 241, 0.75) !important;
        }
      `}</style>

      <div
        className="relative w-full"
        data-qr-scanner-frame
        style={{
          aspectRatio: '1',
          maxWidth: `calc(var(--member-screen-width, min(calc(100vw - 32px), 398px)) * ${QR_BOX_FRAME_RATIO})`,
        }}
      >
        <div
          id="qr-scanner-container"
          className="h-full w-full overflow-hidden rounded-2xl"
        />

        <div
          className="pointer-events-none absolute"
          style={{
            top: '50%',
            left: '50%',
            width: qrBoxSize,
            height: qrBoxSize,
            transform: 'translate(-50%, -50%)',
          }}
        >
          {[
            { top: 0, left: 0, borderTop: true, borderLeft: true, radius: '4px 0 0 0' },
            { top: 0, right: 0, borderTop: true, borderRight: true, radius: '0 4px 0 0' },
            { bottom: 0, left: 0, borderBottom: true, borderLeft: true, radius: '0 0 0 4px' },
            { bottom: 0, right: 0, borderBottom: true, borderRight: true, radius: '0 0 4px 0' },
          ].map((corner, i) => (
            <span
              key={i}
              style={{
                position: 'absolute',
                width: 28,
                height: 28,
                ...(corner.top !== undefined && { top: corner.top }),
                ...(corner.bottom !== undefined && { bottom: corner.bottom }),
                ...(corner.left !== undefined && { left: corner.left }),
                ...(corner.right !== undefined && { right: corner.right }),
                ...(corner.borderTop && { borderTop: '3px solid #F6F4F1' }),
                ...(corner.borderBottom && { borderBottom: '3px solid #F6F4F1' }),
                ...(corner.borderLeft && { borderLeft: '3px solid #F6F4F1' }),
                ...(corner.borderRight && { borderRight: '3px solid #F6F4F1' }),
                borderRadius: corner.radius,
              }}
            />
          ))}
        </div>

        {cameraPermissionDenied && (
          <div
            className="absolute inset-0 flex items-center justify-center rounded-2xl"
            style={{
              zIndex: 1,
              background: darkMode ? '#2C2C2E' : '#d4d4d8',
              color: darkMode ? '#A1A1AA' : 'rgba(44,42,39,0.72)',
            }}
          >
            <VideoCameraSlash size={54} weight="regular" />
          </div>
        )}
      </div>

      <div className="qr-scanner-instructions flex flex-col items-center gap-1 px-4 text-center">
        {cameraPermissionDenied && (
          <p
            style={{
              fontSize: '14px',
              fontWeight: 700,
              color: darkMode ? '#F7F8F9' : '#2C2A27',
              fontFamily: 'var(--font-app)',
              letterSpacing: '0.02em',
              margin: 0,
            }}
          >
            {t('카메라 접근 권한을 허용해 주세요.')}
          </p>
        )}
        <p
          style={{
            display: cameraPermissionDenied ? 'none' : undefined,
            fontSize: '14px',
            fontWeight: 600,
            color: darkMode ? '#F7F8F9' : '#2C2A27',
            fontFamily: 'var(--font-app)',
            letterSpacing: '0.04em',
            margin: 0,
          }}
        >
          {t('매장 QR 코드를 스캔해 주세요')}
        </p>
        <p
          style={{
            fontSize: '12px',
            color: darkMode ? '#A1A1AA' : 'rgba(44,42,39,0.72)',
            fontFamily: 'var(--font-app)',
            letterSpacing: '0.02em',
            margin: 0,
          }}
        >
          {t('카메라가 실행되지 않으면 앱을 재시작해 주세요')}
        </p>
      </div>
    </div>
  )
}
