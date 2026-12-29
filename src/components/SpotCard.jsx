import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getStableViewport, viewportMatches } from '../lib/stableViewport'
import { createPortal } from 'react-dom'
import { ArrowsOutSimple, Image as ImageIcon, MapPin, Ticket, Star, StarFour } from '@phosphor-icons/react'
import { useStoreReviewSummary } from '../hooks/useStoreReviewSummary'
import { computeStarDisplay, formatAverageRating } from '../domain/reviewDomain'
import { getPlaceReviewCriteria } from '../domain/reviewCriteria'
import PlaceIcon from './icons/PlaceIcon'
import { REVIEW_BOX_TYPES, getReviewBoxType, isScrapReviewBox, normalizeScrapBoard, placeImagePrefix } from '../domain/scrapBoard'
import ScrapBoardViewer from './scrap/ScrapBoardViewer'
import ScrapBoardFullscreen from './scrap/ScrapBoardFullscreen'
import { GoodToKnowNotesPanel } from './GoodToKnowNotesPanel'
import { sanitizeRichText } from '../lib/sanitizeHtml'
import { useScrapBoard } from '../hooks/useScrapBoard'
import { useModalFocus } from '../hooks/useModalFocus'
import LightboxCloseButton from './LightboxCloseButton'
import InfoTip from './InfoTip'
import {
  getCommercialLabelStyle,
  getRestaurantCommercialLabel,
  getRestaurantCommercialLabelType,
} from '../lib/restaurantCommercialLabel'
import { t } from '../lib/language'

const SCRAP_IMAGE_PREFIX = placeImagePrefix(import.meta.env.VITE_SUPABASE_URL)

export function RichText({ text, className = '' }) {
  if (!text) return null
  return <span className={className} dangerouslySetInnerHTML={{ __html: sanitizeRichText(text) }} />
}

const DEFAULT_PLACE_CRITERIA = getPlaceReviewCriteria(null)

const DARK_MUTED_ACCENT = '#374151'

function isDarkMode() {
  return (
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains('dark')
  )
}

// ?? Read-only star row ??????????????????????????????????????????

function StarDisplay({
  averageRating,
  showWhenZero = false,
  showAverage = true,
  darkMode = false,
}) {
  if (averageRating == null || Number.isNaN(averageRating)) return null

  const formatted = showWhenZero
    ? averageRating.toFixed(1)
    : formatAverageRating(averageRating)
  if (!formatted) return null

  const { filled, half, empty } = computeStarDisplay(averageRating)

  // Only change grey in dark mode; keep original grey in light mode
  const emptyColor = darkMode ? DARK_MUTED_ACCENT : '#d1d5db'

  return (
    <div className="flex items-center gap-1">
      <div className="flex items-center gap-0.5">
        {/* full orange stars */}
        {Array.from({ length: filled }).map((_, i) => (
          <Star key={'f' + i} size={12} weight="fill" color="#f97316" />
        ))}

        {/* half star: 50% orange, 50% grey */}
        {half && (
          <span key="half" className="relative inline-flex">
            {/* grey full star underneath */}
            <Star size={12} weight="fill" color={emptyColor} />
            {/* left half orange on top */}
            <span
              className="absolute inset-0 overflow-hidden"
              style={{ width: '50%' }}
            >
              <Star size={12} weight="fill" color="#f97316" />
            </span>
          </span>
        )}

        {/* empty grey stars */}
        {Array.from({ length: empty }).map((_, i) => (
          <Star key={'e' + i} size={12} weight="fill" color={emptyColor} />
        ))}
      </div>
      {showAverage && (
        <span className="text-xs text-amber-500 font-medium">{formatted}</span>
      )}
    </div>
  )
}

// ?? Tag bar chart ???????????????????????????????????????????????

function TagBarChart({ tagCounts = {}, reviewCount = 0, criteria = DEFAULT_PLACE_CRITERIA }) {
  const displayTags = criteria
    .map((tag) => ({
      ...tag,
      count: reviewCount > 0 ? Math.max(0, Number(tagCounts?.[tag.key]) || 0) : 0,
    }))
    .sort((a, b) => b.count - a.count)
  const maxCount = displayTags[0]?.count ?? 0
  const hasMemberReviews = reviewCount > 0 && maxCount > 0

  return (
    <div className="spot-card-tag-chart pb-0">
      <div className="spot-card-tag-chart-content pt-3">
        <div className="spot-card-tag-chart-heading mb-3">
          <p className="flex items-center text-xs font-semibold text-gray-500">
            {t('멤버 평가')}
            <InfoTip label={t('멤버 평가')}>{t('실제로 매장 방문을 완료한 방문자의 후기만 모아볼 수 있습니다.')}</InfoTip>
          </p>
        </div>

        <div className="spot-card-tag-chart-rows flex flex-col gap-2.5 pl-4">
          {displayTags.map((tag) => {
            const pct =
              maxCount > 0 ? Math.round((tag.count / maxCount) * 100) : 0

            return (
              <div key={tag.key} className="spot-card-tag-chart-row flex items-center gap-2">
                <div className="spot-card-tag-chart-label flex items-center gap-1 w-28 flex-shrink-0">
                  <PlaceIcon name={tag.icon} size={13} weight="fill" color="#f97316" className="flex-shrink-0" />
                  <span className="min-w-0 break-keep text-xs text-gray-600 [overflow-wrap:anywhere]">
                    {t(tag.label)}
                  </span>
                </div>

                {hasMemberReviews ? (
                  <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-orange-400 rounded-full transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                ) : (
                  <div className="flex-1 h-2 bg-gray-200 rounded-full" />
                )}

                <span className="text-xs text-gray-400 font-medium w-4 text-right flex-shrink-0">
                  {tag.count}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ?? Lightbox ????????????????????????????????????????????????????

const EMPTY_IMAGE_URLS = Object.freeze([])

function Lightbox({ imgs, startIndex, onClose, placeName }) {
  const [index, setIndex] = useState(startIndex)
  const [visible, setVisible] = useState(false)
  const [zoomScale, setZoomScale] = useState(1)
  const [zoomOffset, setZoomOffset] = useState({ x: 0, y: 0 })
  const [zoomGestureActive, setZoomGestureActive] = useState(false)
  const [zoomBounds, setZoomBounds] = useState(null)
  const [imageRatios, setImageRatios] = useState({})
  const [lightboxBounds, setLightboxBounds] = useState(() => ({
    width: window.innerWidth * 0.9,
    height: window.innerHeight * 0.9,
  }))
  const touchStartX = useRef(null)
  const touchStartY = useRef(null)
  const dialogRef = useRef(null)
  const activePhotoRef = useRef(null)
  const pinchStartDistance = useRef(null)
  const pinchStartCenter = useRef(null)
  const zoomGestureMode = useRef(null)
  const zoomBoundsRef = useRef(null)
  const zoomOffsetRef = useRef({ x: 0, y: 0 })
  const panStart = useRef(null)
  const zoomResetTimer = useRef(null)
  const activeImageRatio = imageRatios[index] || 1
  const imageMaxHeight = lightboxBounds.height - (imgs.length > 1 ? 38 : 0)
  const imageWidth = Math.min(lightboxBounds.width, imageMaxHeight * activeImageRatio)
  const imageHeight = imageWidth / activeImageRatio

  const resetZoom = useCallback(() => {
    if (zoomResetTimer.current) {
      window.clearTimeout(zoomResetTimer.current)
      zoomResetTimer.current = null
    }
    pinchStartDistance.current = null
    pinchStartCenter.current = null
    zoomGestureMode.current = null
    zoomBoundsRef.current = null
    zoomOffsetRef.current = { x: 0, y: 0 }
    panStart.current = null
    setZoomScale(1)
    setZoomOffset({ x: 0, y: 0 })
    setZoomGestureActive(false)
    setZoomBounds(null)
  }, [])

  const animateZoomReset = () => {
    pinchStartDistance.current = null
    pinchStartCenter.current = null
    zoomGestureMode.current = null
    panStart.current = null
    zoomOffsetRef.current = { x: 0, y: 0 }
    setZoomScale(1)
    setZoomOffset({ x: 0, y: 0 })
    setZoomGestureActive(false)
    if (zoomResetTimer.current) window.clearTimeout(zoomResetTimer.current)
    zoomResetTimer.current = window.setTimeout(() => {
      zoomBoundsRef.current = null
      setZoomBounds(null)
      zoomResetTimer.current = null
    }, 240)
  }

  const goToIndex = useCallback((nextIndex) => {
    const clampedIndex = Math.max(0, Math.min(nextIndex, imgs.length - 1))
    if (clampedIndex === index) return
    resetZoom()
    setIndex(clampedIndex)
  }, [imgs.length, index, resetZoom])

  // zoom-in + fade-in on open
  useEffect(() => {
    requestAnimationFrame(() => setVisible(true))
  }, [])

  useEffect(() => {
    const updateBounds = () => setLightboxBounds({
      width: window.innerWidth * 0.9,
      height: window.innerHeight * 0.9,
    })
    window.addEventListener('resize', updateBounds)
    return () => window.removeEventListener('resize', updateBounds)
  }, [])

  useEffect(() => {
    ;[index, index - 1, index + 1]
      .filter((nextIndex) => nextIndex >= 0 && nextIndex < imgs.length)
      .forEach((nextIndex) => {
        const image = new Image()
        image.decoding = 'async'
        image.src = imgs[nextIndex]
        image.decode?.().catch(() => {})
      })
  }, [imgs, index])

  useEffect(() => () => {
    if (zoomResetTimer.current) window.clearTimeout(zoomResetTimer.current)
  }, [])

  const handleClose = useCallback(() => {
    resetZoom()
    setVisible(false)
    setTimeout(() => onClose(), 250)
  }, [onClose, resetZoom])
  const handleDialogKeyDown = useModalFocus(dialogRef, handleClose)

  const handleTouchStart = (e) => {
    if (
      e.touches.length === 2 &&
      e.target instanceof Element &&
      e.target.closest('[data-lightbox-active-photo="true"]')
    ) {
      if (zoomResetTimer.current) {
        window.clearTimeout(zoomResetTimer.current)
        zoomResetTimer.current = null
      }
      const [first, second] = e.touches
      pinchStartDistance.current = Math.hypot(
        second.clientX - first.clientX,
        second.clientY - first.clientY,
      )
      pinchStartCenter.current = {
        x: (first.clientX + second.clientX) / 2,
        y: (first.clientY + second.clientY) / 2,
      }
      zoomGestureMode.current = 'pinch'
      zoomOffsetRef.current = { x: 0, y: 0 }
      setZoomOffset({ x: 0, y: 0 })
      setZoomScale(1)
      setZoomGestureActive(true)
      const rect = activePhotoRef.current?.getBoundingClientRect()
      if (rect) {
        const bounds = {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        }
        zoomBoundsRef.current = bounds
        setZoomBounds(bounds)
      }
      touchStartX.current = null
      touchStartY.current = null
      e.preventDefault()
      e.stopPropagation()
      return
    }
    if (zoomGestureMode.current) {
      e.stopPropagation()
      return
    }
    if (e.touches.length !== 1) return
    touchStartX.current = e.touches[0].clientX
    touchStartY.current = e.touches[0].clientY
  }

  const handleTouchMove = (e) => {
    if (zoomGestureMode.current === 'pinch' && e.touches.length === 2 && pinchStartDistance.current) {
      e.preventDefault()
      e.stopPropagation()
      const [first, second] = e.touches
      const distance = Math.hypot(
        second.clientX - first.clientX,
        second.clientY - first.clientY,
      )
      const center = {
        x: (first.clientX + second.clientX) / 2,
        y: (first.clientY + second.clientY) / 2,
      }
      const scale = Math.min(3, Math.max(1, distance / pinchStartDistance.current))
      const bounds = zoomBoundsRef.current
      const startCenter = pinchStartCenter.current
      setZoomScale(scale)
      if (bounds && startCenter) {
        const imageCenterX = bounds.left + bounds.width / 2
        const imageCenterY = bounds.top + bounds.height / 2
        const offset = {
          x: center.x - (imageCenterX + scale * (startCenter.x - imageCenterX)),
          y: center.y - (imageCenterY + scale * (startCenter.y - imageCenterY)),
        }
        zoomOffsetRef.current = offset
        setZoomOffset(offset)
      }
      return
    }

    if (zoomGestureMode.current === 'pan' && e.touches.length === 1) {
      e.preventDefault()
      e.stopPropagation()
      const touch = e.touches[0]
      const start = panStart.current
      if (start) {
        const offset = {
          x: start.offset.x + touch.clientX - start.x,
          y: start.offset.y + touch.clientY - start.y,
        }
        zoomOffsetRef.current = offset
        setZoomOffset(offset)
      }
    }
  }

  const handleTouchEnd = (e) => {
    if (zoomGestureMode.current) {
      if (e.touches.length === 1 && zoomGestureMode.current === 'pinch') {
        const touch = e.touches[0]
        zoomGestureMode.current = 'pan'
        panStart.current = {
          x: touch.clientX,
          y: touch.clientY,
          offset: zoomOffsetRef.current,
        }
      } else if (e.touches.length === 0) {
        animateZoomReset()
      }
      touchStartX.current = null
      touchStartY.current = null
      e.stopPropagation()
      return
    }
    if (e.touches.length > 0) return
    if (touchStartX.current == null || touchStartY.current == null) return

    const dx = e.changedTouches[0].clientX - touchStartX.current
    const dy = e.changedTouches[0].clientY - touchStartY.current

    const absDx = Math.abs(dx)
    const absDy = Math.abs(dy)

    // Vertical swipe (up or down) → close
    if (absDy > absDx && absDy > 60) {
      handleClose()
    }
    // Horizontal swipe → next / prev
    else if (absDx > absDy && absDx > 40) {
      if (dx < 0) {
        // swipe left → next
        goToIndex(index + 1)
      } else {
        // swipe right → prev
        if (index === 0) handleClose()
        else goToIndex(index - 1)
      }
    }

    touchStartX.current = null
    touchStartY.current = null
  }

  return createPortal(
    <>
      <style>{`
        @keyframes lightboxZoomIn {
          from { transform: translateY(-18px) scale(0.9); }
          to { transform: translateY(-18px) scale(1); }
        }
        .lightbox-zoom-enter {
          animation: lightboxZoomIn 0.25s cubic-bezier(0.2,0,0,1) forwards;
        }
      `}</style>
      {zoomBounds && typeof document !== 'undefined' && createPortal(
        <img
          src={imgs[index]}
          alt=""
          aria-hidden="true"
          draggable={false}
          style={{
            position: 'fixed',
            left: zoomBounds.left,
            top: zoomBounds.top,
            width: zoomBounds.width,
            height: zoomBounds.height,
            objectFit: 'contain',
            borderRadius: 12,
            boxShadow: '0 8px 40px rgba(0,0,0,0.5)',
            transform: `translate3d(${zoomOffset.x}px, ${zoomOffset.y}px, 0) scale(${zoomScale})`,
            transformOrigin: 'center center',
            transition: zoomGestureActive ? 'none' : 'transform 240ms cubic-bezier(0.2,0.8,0.2,1)',
            willChange: 'transform',
            zIndex: 2001,
            pointerEvents: 'none',
            userSelect: 'none',
            WebkitUserSelect: 'none',
          }}
        />,
        document.body,
      )}

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('매장 사진 보기')}
        tabIndex={-1}
        onKeyDown={(event) => {
          handleDialogKeyDown(event)
          if (event.defaultPrevented) return
          if (event.key === 'ArrowRight') {
            event.preventDefault()
            goToIndex(index + 1)
          } else if (event.key === 'ArrowLeft') {
            event.preventDefault()
            if (index === 0) handleClose()
            else goToIndex(index - 1)
          }
        }}
        onClick={(event) => { event.stopPropagation(); handleClose() }}
        onPointerDown={(event) => event.stopPropagation()}
        onTouchStart={(event) => { event.stopPropagation(); handleTouchStart(event) }}
        onTouchMove={(event) => { event.stopPropagation(); handleTouchMove(event) }}
        onTouchEnd={(event) => { event.stopPropagation(); handleTouchEnd(event) }}
        onTouchCancel={(event) => { event.stopPropagation(); handleTouchEnd(event) }}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 2147483647,
          background: 'rgba(0, 0, 0, 0.75)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: visible ? 1 : 0,
          transition: 'opacity 0.25s ease',
          touchAction: 'none',
        }}
      >
        <LightboxCloseButton label={t('매장 사진 보기 닫기')} onClose={handleClose} />
        <div
          onClick={(e) => e.stopPropagation()}
          className={visible ? 'lightbox-zoom-enter' : ''}
          style={{
            width: '100%',
            maxWidth: '90vw',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
          }}
        >
          <div style={{ width: `${imageWidth}px`, height: `${imageHeight}px`, overflow: 'hidden' }}>
          <div
            style={{
              display: 'flex',
              width: '100%',
              height: '100%',
              transform: `translateX(-${index * 100}%)`,
              transition: 'transform 0.3s ease',
            }}
            className="slide-motion"
          >
            {imgs.map((src, imgIndex) => (
              <div
                key={`${src}-${imgIndex}`}
                style={{
                  width: '100%',
                  height: '100%',
                  flexShrink: 0,
                  padding: '0 6px',
                  boxSizing: 'border-box',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <img
                  ref={imgIndex === index ? activePhotoRef : null}
                  src={src}
                  alt={t('{placeName} 사진 {n}', { placeName, n: imgIndex + 1 })}
                  data-lightbox-active-photo={imgIndex === index ? 'true' : undefined}
                  decoding="async"
                  fetchPriority={imgIndex === index ? 'high' : 'auto'}
                  loading={Math.abs(imgIndex - index) <= 1 ? 'eager' : 'lazy'}
                  onLoad={(event) => {
                    const ratio = event.currentTarget.naturalWidth / event.currentTarget.naturalHeight
                    if (Number.isFinite(ratio) && ratio > 0) {
                      setImageRatios((previous) => previous[imgIndex] === ratio ? previous : { ...previous, [imgIndex]: ratio })
                    }
                  }}
                  style={{
                    maxWidth: '100%',
                    maxHeight: '100%',
                    objectFit: 'contain',
                    borderRadius: 12,
                    boxShadow: '0 8px 40px rgba(0,0,0,0.5)',
                    opacity: zoomBounds && imgIndex === index && zoomGestureActive ? 0 : 1,
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                  }}
                  draggable={false}
                />
              </div>
            ))}
          </div>
          </div>

        {imgs.length > 1 && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              // 24px targets around 8px dots; the margins keep the dots in place.
              marginTop: -4,
              marginBottom: -8,
            }}
          >
            {imgs.map((_, i) => (
              <button
                type="button"
                key={i}
                aria-label={t('사진 {n} 보기', { n: i + 1 })}
                aria-current={i === index ? 'true' : undefined}
                onClick={(e) => {
                  e.stopPropagation()
                  goToIndex(i)
                }}
                className="flex items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
                style={{
                  width: 24,
                  height: 24,
                  border: 0,
                  padding: 0,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: i === index ? 8 : 6,
                    height: i === index ? 8 : 6,
                    borderRadius: '999px',
                    background: i === index ? '#fff' : 'rgba(255,255,255,0.4)',
                    transition: 'all 0.2s',
                  }}
                />
              </button>
            ))}
          </div>
        )}
      </div>
      </div>
    </>,
    document.body,
  )
}

// ?? Thumbnail grid (same on mobile + desktop) ???????????????????

function ImageThumbnails({ imgs, onTap, darkMode, placeName }) {
  return (
    <>
      <style>{`
        @keyframes spotImageLoadingShimmer {
          0%, 100% { opacity: 0.12; }
          50% { opacity: 0.88; }
        }
      `}</style>
      <div className="relative">
        <div
          className="flex gap-1 overflow-x-auto"
          style={{
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
          }}
        >
          {imgs.map((url, i) => (
            <SpotImageThumbnail
              key={`${url}-${i}`}
              url={url}
              index={i}
              onTap={() => onTap(i)}
              darkMode={darkMode}
              placeName={placeName}
            />
          ))}
        </div>
      </div>
    </>
  )
}

function SpotImageThumbnail({ url, index, onTap, darkMode, placeName }) {
  const [loaded, setLoaded] = useState(false)
  const revealImage = () => setLoaded(true)

  return (
    <button
      type="button"
      onClick={onTap}
      className="spot-card-short-photo-thumbnail relative block flex-shrink-0 overflow-hidden rounded-xl"
      style={{
        width: '100px',
        height: '125px',
        cursor: 'zoom-in',
        background: darkMode ? '#27272a' : '#e5e7eb',
      }}
    >
      {!loaded && (
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{ background: darkMode ? '#27272a' : '#e5e7eb' }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: darkMode ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.62)',
              animation: 'spotImageLoadingShimmer 2.4s ease-in-out infinite',
            }}
          />
        </div>
      )}
      <img
        src={url}
        alt={t('{placeName} 사진 {n}', { placeName, n: index + 1 })}
        loading="eager"
        decoding="async"
        fetchPriority={index === 0 ? 'high' : 'low'}
        onLoad={revealImage}
        onError={() => setLoaded(true)}
        className="photo-outline"
        style={{
          borderRadius: 'inherit',
          position: 'relative',
          zIndex: 1,
          width: '100px',
          height: '125px',
          objectFit: 'cover',
          display: 'block',
          opacity: loaded ? 1 : 0,
          transition: 'opacity 0.28s ease',
        }}
        draggable={false}
      />
    </button>
  )
}

// The Google Maps button's resting position under a tall card, remembered for
// the session per viewport size. Compact cards reuse it so the button stays in
// place when the member taps another marker (the compact card fits its text
// above the button instead of moving the button).
const BUTTON_ANCHOR_STORAGE_KEY = 'uvain:spot-card-button-anchor'
let rememberedButtonAnchor = (() => {
  try {
    const stored = JSON.parse(window.localStorage.getItem(BUTTON_ANCHOR_STORAGE_KEY) || 'null')
    return stored && typeof stored.key === 'string' && Number.isFinite(stored.y) ? stored : null
  } catch {
    return null
  }
})()

function rememberButtonAnchor(y) {
  rememberedButtonAnchor = { key: viewportKey(), y }
  try {
    window.localStorage.setItem(BUTTON_ANCHOR_STORAGE_KEY, JSON.stringify(rememberedButtonAnchor))
  } catch {
    // Storage unavailable: the position is still kept for this session.
  }
}

function viewportKey() {
  return typeof window === 'undefined' ? '' : `v4:${window.location.pathname}:${getStableViewport().width}x${getStableViewport().height}`
}

// Switching markers while a card is open: the old content (and label) fades
// out, the new place is swapped in while invisible, then fades in while the
// card eases to its new height. The sheet itself never replays its entrance.
const CONTENT_FADE_MS = 150

const SPEECH_BUBBLE_ORANGE = '#f97316'
const speechBubblePiece = (edge, height) => {
  const mask = `url(/spotcard-speech-bubble.png) ${edge} / 100% auto no-repeat`
  return { aspectRatio: `3435 / ${height}`, backgroundColor: SPEECH_BUBBLE_ORANGE, mask, WebkitMask: mask }
}

// The bubble picture (3435 x 612) is cut at row 304, where both sides are straight.
// A longer review adds height there, so the corners and the tail keep their shape.
function SpeechBubbleShape() {
  return (
    <div aria-hidden="true" className="col-start-1 row-start-1 flex w-[97.5%] select-none flex-col">
      <div className="shrink-0" style={speechBubblePiece('top', 304)} />
      <div className="relative grow">
        {/* 1px over each piece, so no hairline shows between them */}
        <div
          className="absolute -inset-y-px"
          style={{ left: '3.44%', right: '0.88%', backgroundColor: SPEECH_BUBBLE_ORANGE }}
        />
      </div>
      <div className="shrink-0" style={speechBubblePiece('bottom', 308)} />
    </div>
  )
}

export function SpotCard(props) {
  const { selected } = props
  const [shownSpot, setShownSpot] = useState(selected)
  const switching = Boolean(selected && shownSpot && selected.id !== shownSpot.id)

  useEffect(() => {
    if (!selected || !shownSpot || selected.id === shownSpot.id) return undefined
    const timer = window.setTimeout(() => setShownSpot(selected), CONTENT_FADE_MS)
    return () => window.clearTimeout(timer)
  }, [selected, shownSpot])

  // Same place, updated record (e.g. new rating): show it right away.
  const displayed = !shownSpot || (selected && selected.id === shownSpot.id) ? selected : shownSpot
  return <SpotCardSheet {...props} selected={displayed} contentVisible={!switching} />
}

function SpotCardSheet({
  selected,
  contentVisible = true,
  onClose,
  onClosingStart,
  currentUserId,
  currentUserEmail,
  currentUsername,
  canComment,
  isAdmin,
  reviewAudience = 'public',
}) {
  const [cardHeightValue, setCardHeightValue] = useState(0)
  const [cardIsExpanded, setCardIsExpanded] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [closing, setClosing] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(null)
  const [isVisible, setIsVisible] = useState(false)
  const [darkMode, setDarkMode] = useState(() => isDarkMode())
  const [sheetMaxHeight, setSheetMaxHeight] = useState(0)
  const [googleMapsButtonCenterY, setGoogleMapsButtonCenterY] = useState(null)
  // Compact cards grow to fit their text so the fixed Google Maps button
  // always sits below it, whatever the screen size.
  const [compactFitHeight, setCompactFitHeight] = useState(0)
  const compactFitHeightRef = useRef(0)
  const compactTextEndRef = useRef(null)
  const googleMapsButtonRef = useRef(null)
  // Button position for as long as this card stays open: set once (from the
  // remembered position or the first measurement) and reused for every marker
  // the member switches to, so the button never moves. Cleared on resize.
  const sessionAnchorRef = useRef(null)
  const selectedId = selected?.id
  const [reviewBoxPanelState, setReviewBoxPanelState] = useState(() => ({ selectedId, value: 'guide' }))
  const startYRef = useRef(0)
  const startHeightRef = useRef(0)
  const lastYRef = useRef(0)
  const cardRef = useRef(null)
  const contentRef = useRef(null)
  const previousSpotRef = useRef(null)
  const reviewBoxTouchStartRef = useRef(null)
  // 낙서장 full screen: remembers which place it was opened for.
  const [scrapFullscreenId, setScrapFullscreenId] = useState(null)
  const contentScrollTouchRef = useRef(null)

  const imgs = selected?.image_urls || EMPTY_IMAGE_URLS
  const reviewBoxPanel = reviewBoxPanelState.selectedId === selectedId
    ? reviewBoxPanelState.value
    : 'guide'
  const setReviewBoxPanel = (value) => setReviewBoxPanelState({ selectedId, value })
  const imagesKey = imgs.join('|')
  const hasImages = imgs.length > 0

  const { summary } = useStoreReviewSummary(
    selected?.partnership_id,
    reviewAudience,
  )
  const storedScrapBoard = useScrapBoard(selectedId, isScrapReviewBox(getReviewBoxType(selected)))

  const WIN_H = getStableViewport().height

  const isTallSpotCard = selected?.spot_card_height === 'tall'
  const isLandscapeFullSpotCard =
    selected?.spot_card_height === 'full' &&
    typeof window !== 'undefined' &&
    viewportMatches({ orientation: 'landscape', maxHeight: 600 })
  const spotCardHeightMode =
    selected?.spot_card_height === 'full' || selected?.spot_card_height === 'tall'
      ? 'full'
      : 'compact'
  const FULL_HEIGHT = Math.min(WIN_H * 0.44, 315)
  const MAX_HEIGHT = sheetMaxHeight || WIN_H
  const COMPACT_HEIGHT = Math.min(
    Math.max(Math.min(WIN_H * 0.22, 150), compactFitHeight),
    MAX_HEIGHT * 0.8,
  )
  const LANDSCAPE_FULL_COLLAPSED_HEIGHT = Math.min(
    Math.max(WIN_H * 0.68, 240),
    MAX_HEIGHT * 0.84,
    315,
  )
  const MIN_HEIGHT = spotCardHeightMode === 'full'
    ? isLandscapeFullSpotCard
      ? LANDSCAPE_FULL_COLLAPSED_HEIGHT
      : FULL_HEIGHT
    : COMPACT_HEIGHT
  const cardHeight = Math.min(cardHeightValue, MAX_HEIGHT)
  const setCardHeight = (height) => {
    const nextHeight = Math.min(height, MAX_HEIGHT)
    setCardHeightValue(nextHeight)
    setCardIsExpanded(
      spotCardHeightMode === 'full' && nextHeight >= MAX_HEIGHT * 0.85,
    )
  }
  const SHEET_RADIUS = 20

  useEffect(() => {
    if (typeof window === 'undefined' || typeof Image === 'undefined' || imgs.length === 0) {
      return undefined
    }

    let cancelled = false
    let idleId = null

    const preloadImages = () => {
      if (cancelled) return

      imgs.forEach((url, index) => {
        const img = new Image()
        img.decoding = 'async'
        img.fetchPriority = index === 0 ? 'high' : 'low'
        img.src = url
        img.decode?.().catch(() => {})
      })
    }

    const timeoutId = window.setTimeout(() => {
      if ('requestIdleCallback' in window) {
        idleId = window.requestIdleCallback(preloadImages, { timeout: 1500 })
      } else {
        preloadImages()
      }
    }, 350)

    return () => {
      cancelled = true
      window.clearTimeout(timeoutId)
      if (idleId != null && 'cancelIdleCallback' in window) {
        window.cancelIdleCallback(idleId)
      }
    }
  }, [imgs, imagesKey])

  // Trigger animation on mount
  useEffect(() => {
    if (selectedId) {
      const parentHeight = cardRef.current?.parentElement?.clientHeight
      const measuredMaxHeight = parentHeight || WIN_H
      if (parentHeight) setSheetMaxHeight(parentHeight)

      // Use the measured sheet limit for the first collapsed height. In landscape,
      // the available sheet height can be much shorter than the viewport; using
      // the viewport-derived value here can make the initial card look expanded.
      const initialMinHeight = spotCardHeightMode === 'full'
        ? isLandscapeFullSpotCard
          ? Math.min(
              Math.max(WIN_H * 0.68, 240),
              measuredMaxHeight * 0.84,
              315,
            )
          : FULL_HEIGHT
        : COMPACT_HEIGHT

      const previousSpot = previousSpotRef.current
      const isSameCardType =
        previousSpot?.heightMode === spotCardHeightMode

      previousSpotRef.current = {
        id: selectedId,
        heightMode: spotCardHeightMode,
      }

      // Another marker while the card is open: never replay the entrance.
      // Same card type keeps its height; a different type eases to its new
      // collapsed height (the sheet's transform transition animates it).
      if (previousSpot && previousSpot.id !== selectedId) {
        setClosing(false)
        if (!isSameCardType) {
          setCardIsExpanded(false)
          setCardHeightValue(initialMinHeight)
        }
        return
      }

      // Updating the selected record for the current marker should not restart
      // the card animation either.
      if (previousSpot?.id === selectedId) return

      setIsVisible(false)
      setCardHeightValue(initialMinHeight)
      setCardIsExpanded(false)
      setClosing(false)
      // Trigger animation on next frame
      requestAnimationFrame(() => setIsVisible(true))
    }
  }, [selectedId, MIN_HEIGHT, spotCardHeightMode, WIN_H, isLandscapeFullSpotCard, FULL_HEIGHT, COMPACT_HEIGHT])

  useEffect(() => {
    if (!selectedId) return undefined

    const measureSheet = () => {
      const parentHeight = cardRef.current?.parentElement?.clientHeight
      if (parentHeight) setSheetMaxHeight(parentHeight)

      const viewportHeight = getStableViewport().height || 700
      const nextMaxHeight = parentHeight || viewportHeight
      const landscapeFullMode =
        spotCardHeightMode === 'full' &&
        viewportMatches({ orientation: 'landscape', maxHeight: 600 })
      const nextMinHeight = spotCardHeightMode === 'full'
        ? landscapeFullMode
          ? Math.min(
              Math.max(viewportHeight * 0.68, 240),
              nextMaxHeight * 0.84,
              315,
            )
          : Math.min(viewportHeight * 0.44, 315)
        : Math.min(
            Math.max(Math.min(viewportHeight * 0.22, 150), compactFitHeightRef.current),
            nextMaxHeight * 0.8,
          )

      setCardHeightValue(cardIsExpanded ? nextMaxHeight : nextMinHeight)
    }

    measureSheet()
    window.addEventListener('resize', measureSheet)
    window.addEventListener('orientationchange', measureSheet)
    return () => {
      window.removeEventListener('resize', measureSheet)
      window.removeEventListener('orientationchange', measureSheet)
    }
  }, [selectedId, spotCardHeightMode, selected?.spot_card_height, cardIsExpanded])

  const showGoogleMapsButtonSetting = selected?.show_google_maps_button !== false
  useLayoutEffect(() => {
    if (!selectedId || spotCardHeightMode === 'full') {
      compactFitHeightRef.current = 0
      setCompactFitHeight(0)
      return undefined
    }

    const measureCompactFit = () => {
      const sheet = cardRef.current
      const container = sheet?.parentElement
      const textEnd = compactTextEndRef.current
      if (!sheet || !container || !textEnd) return

      // Both share the sheet's transform, so this is the text's height inside the card.
      const textBottom = textEnd.getBoundingClientRect().top - sheet.getBoundingClientRect().top
      let buttonSpace = 0
      const button = googleMapsButtonRef.current
      if (showGoogleMapsButtonSetting && button) {
        const transform = window.getComputedStyle(button).transform
        const offsetY = transform && transform !== 'none' ? new DOMMatrixReadOnly(transform).m42 : 0
        const buttonTop = button.getBoundingClientRect().top - offsetY
        buttonSpace = Math.max(0, container.getBoundingClientRect().bottom - buttonTop)
      }
      const next = Math.ceil(textBottom + buttonSpace + 12)
      if (next === compactFitHeightRef.current) return
      compactFitHeightRef.current = next
      setCompactFitHeight(next)
    }

    measureCompactFit()
    const frame = requestAnimationFrame(measureCompactFit)
    document.fonts?.ready?.then(measureCompactFit).catch(() => {})
    window.addEventListener('resize', measureCompactFit)
    window.addEventListener('orientationchange', measureCompactFit)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', measureCompactFit)
      window.removeEventListener('orientationchange', measureCompactFit)
    }
  }, [selected, selectedId, spotCardHeightMode, showGoogleMapsButtonSetting, sheetMaxHeight])

  // Keep a resting compact card at its fitted height.
  useEffect(() => {
    if (!selectedId || spotCardHeightMode === 'full' || closing) return
    setCardHeightValue(COMPACT_HEIGHT)
  }, [COMPACT_HEIGHT, selectedId, spotCardHeightMode, closing])

  // Watch dark mode changes
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return undefined

    const syncDarkMode = () => setDarkMode(isDarkMode())

    const observer = new MutationObserver(syncDarkMode)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })

    syncDarkMode()
    return () => observer.disconnect()
  }, [])

  // Opened from a map marker with the keyboard: continue inside the card, and
  // return to that marker when the card closes. Taps never move focus.
  const keyboardMarkerIdRef = useRef(null)
  useEffect(() => {
    if (!selectedId) return
    const marker = document.activeElement
    if (!marker?.matches?.('.custom-marker:focus-visible')) return
    keyboardMarkerIdRef.current = String(selectedId)
    cardRef.current?.focus({ preventScroll: true })
  }, [selectedId])

  const returnFocusToMarker = () => {
    const markerId = keyboardMarkerIdRef.current
    if (!markerId) return
    const active = document.activeElement
    if (active && active !== document.body && !cardRef.current?.contains(active)) return
    document.querySelector(`.custom-marker[data-id="${CSS.escape(markerId)}"]`)
      ?.focus({ preventScroll: true })
  }

  const triggerClose = () => {
    onClosingStart?.()
    setClosing(true)
    setTimeout(() => {
      returnFocusToMarker()
      onClose()
    }, 320)
  }

  const snapTo = (height) => setCardHeight(height)

  const handleTouchStart = (e) => {
    startYRef.current = e.touches[0].clientY
    lastYRef.current = e.touches[0].clientY
    startHeightRef.current = spotCardHeightMode === 'full'
      ? cardHeight
      : cardRef.current?.offsetHeight || MIN_HEIGHT
    const scrapScroller = !isCollapsed ? e.target.closest?.('.spot-card-scrap-scroller') : null
    if (scrapScroller) {
      // The 낙서장 scrolls on its own; at its top, pulling down still moves the sheet.
      contentScrollTouchRef.current = { element: scrapScroller, mode: 'content' }
      setIsDragging(false)
      return
    }
    const scrollableContent = e.target.closest?.('.spot-card-expanded-content')
    const landscapeReviewGuide = e.target.closest?.('.spot-card-landscape-review-guide')
    const canScrollLandscapeGuide = Boolean(landscapeReviewGuide && isLandscapeExpandedSpotCard)
    const canScrollCardContent = Boolean(
      scrollableContent &&
      spotCardHeightMode === 'full' &&
      !isCollapsed &&
      viewportMatches({ orientation: 'portrait' }),
    ) || canScrollLandscapeGuide
    contentScrollTouchRef.current = canScrollCardContent
      ? { element: canScrollLandscapeGuide ? landscapeReviewGuide : scrollableContent, mode: 'content' }
      : null
    setIsDragging(!canScrollCardContent)
  }

  const handleTouchMove = (e) => {
    lastYRef.current = e.touches[0].clientY
    const delta = startYRef.current - e.touches[0].clientY

    const contentTouch = contentScrollTouchRef.current
    if (contentTouch) {
      const { element } = contentTouch
      const atTop = element.scrollTop <= 0
      const atBottom = element.scrollTop + element.clientHeight >= element.scrollHeight - 1
      if (delta > 0 && !atBottom) {
        contentTouch.mode = 'content'
        setIsDragging(false)
        return
      }
      if (delta < 0 && !atTop) {
        contentTouch.mode = 'content'
        setIsDragging(false)
        return
      }
      if (delta > 0 && atBottom) {
        contentTouch.mode = 'content'
        setIsDragging(false)
        return
      }
      if (delta < 0 && atTop) {
        contentTouch.mode = 'sheet'
        setIsDragging(true)
      }
    }

    if (!isDragging && contentTouch?.mode !== 'sheet') return

    // Prevent scroll when clearly vertical swipe (like membership card)
    if (Math.abs(delta) > 10) {
      e.preventDefault()
    }
    // Snapping happens in handleTouchEnd.
  }

  const handleTouchEnd = () => {
    const contentTouch = contentScrollTouchRef.current
    contentScrollTouchRef.current = null
    setIsDragging(false)

    if (contentTouch && contentTouch.mode !== 'sheet') return

    const delta = startYRef.current - lastYRef.current
    const startH = startHeightRef.current

    const wasMax = startH >= MAX_HEIGHT * 0.85
    const wasMin = startH <= MIN_HEIGHT * 1.15

    if (spotCardHeightMode !== 'full') {
      if (delta < -40) triggerClose()
      return
    }

    if (delta > 40) {
      snapTo(MAX_HEIGHT)
    } else if (delta < -40) {
      if (wasMax) snapTo(MIN_HEIGHT)
      else if (wasMin) triggerClose()
      else snapTo(MIN_HEIGHT)
    } else {
      const mid = (MIN_HEIGHT + MAX_HEIGHT) / 2
      snapTo(startH >= mid ? MAX_HEIGHT : MIN_HEIGHT)
    }
  }

  const isMax = spotCardHeightMode === 'full'
    ? cardIsExpanded
    : cardHeight >= MAX_HEIGHT * 0.85
  const isCollapsed = spotCardHeightMode === 'full'
    ? !cardIsExpanded
    : cardHeight < MAX_HEIGHT * 0.85
  // A closed card, or another place, starts from the top again.
  useEffect(() => {
    if (contentRef.current) contentRef.current.scrollTop = 0
  }, [isCollapsed, selectedId])
  const isTitleClamped =
    spotCardHeightMode === 'full' && isCollapsed && !isLandscapeFullSpotCard
  const isLandscapeExpandedSpotCard =
    spotCardHeightMode === 'full' &&
    !isCollapsed &&
    typeof window !== 'undefined' &&
    viewportMatches({ orientation: 'landscape', maxHeight: 600 })
  const isLandscapeFullMode =
    spotCardHeightMode === 'full' &&
    typeof window !== 'undefined' &&
    viewportMatches({ orientation: 'landscape', maxHeight: 600 })

  // Keep the review panel's landscape geometry stable throughout the sheet
  // transition. Reflowing it as the place info collapsed animated its top half.
  const shouldUseLandscapeExpandedLayout = isLandscapeFullMode

  const isTallCollapsed = isTallSpotCard && isCollapsed
  const showFixedGoogleMapsButton =
    spotCardHeightMode !== 'full' || isCollapsed || isLandscapeFullMode
  const googleMapsReservedSpace = spotCardHeightMode === 'full'
    ? shouldUseLandscapeExpandedLayout
      ? 0
      : isCollapsed
        ? 86
        : 56
    : 64
  const speechBubbleGapPx = isTallSpotCard && !hasImages
    ? isCollapsed
      ? 8
      : 16
    : 32
  // default: show stars unless admin explicitly turned them off
  const showRating = selected.show_rating !== false
  // Keep the action enabled for existing spots until an admin explicitly hides it.
  const showGoogleMapsButton = selected.show_google_maps_button !== false
  const shouldCenterGoogleMapsButtonInPortrait =
    spotCardHeightMode === 'full' &&
    isCollapsed &&
    typeof window !== 'undefined' &&
    viewportMatches({ orientation: 'portrait' })
  const isPortraitViewport =
    typeof window !== 'undefined' && viewportMatches({ orientation: 'portrait' })
  const rememberedAnchorY = rememberedButtonAnchor?.key === viewportKey() ? rememberedButtonAnchor.y : null
  // Tall cards centre the button; compact cards (portrait) keep it where the
  // last tall card put it.
  const buttonAnchorY = googleMapsButtonCenterY ?? (
    (shouldCenterGoogleMapsButtonInPortrait || (spotCardHeightMode !== 'full' && isPortraitViewport))
      ? rememberedAnchorY
      : null
  )
  const shouldShowGoogleMapsButton =
    showFixedGoogleMapsButton &&
    isVisible &&
    !closing &&
    (!shouldCenterGoogleMapsButtonInPortrait || buttonAnchorY != null)

  useEffect(() => {
    if (
      !selectedId ||
      !showGoogleMapsButton ||
      !shouldCenterGoogleMapsButtonInPortrait ||
      closing ||
      !isVisible
    ) {
      setGoogleMapsButtonCenterY(null)
      return undefined
    }

    // Keep the current position while another marker's card is measured, so
    // the button does not disappear and reappear (blink) between markers.
    let measureTimer = null
    let measureFrame = null
    const measureCenter = () => {
      const sheet = cardRef.current
      const imageBox = sheet?.querySelector(
        '.spot-card-short-photo-strip, .spot-card-short-photo-placeholder',
      )
      const bottomTabs = document.querySelector('.app-landscape-bottom-tabs')
      if (!sheet || !imageBox || !bottomTabs || !viewportMatches({ orientation: 'portrait' })) {
        setGoogleMapsButtonCenterY(null)
        return
      }

      // Measure where the photo box will rest, even while the sheet is still
      // sliding in, so the button can slide up together with the card.
      const restingOffset = Number(sheet.dataset.restingOffset) || 0
      const transform = window.getComputedStyle(sheet).transform
      const currentOffset = transform && transform !== 'none'
        ? new DOMMatrixReadOnly(transform).m42
        : restingOffset
      const imageBottom = imageBox.getBoundingClientRect().bottom - (currentOffset - restingOffset)
      const tabsTop = bottomTabs.getBoundingClientRect().top
      const nextCenter = Math.round((imageBottom + tabsTop) / 2)
      if (Number.isFinite(nextCenter)) {
        rememberButtonAnchor(nextCenter)
        sessionAnchorRef.current = { key: viewportKey(), y: nextCenter }
        setGoogleMapsButtonCenterY((current) => (current === nextCenter ? current : nextCenter))
      }
    }
    const placeButton = () => {
      const key = viewportKey()
      if (!sessionAnchorRef.current && rememberedButtonAnchor?.key === key) {
        sessionAnchorRef.current = rememberedButtonAnchor
      }
      const anchor = sessionAnchorRef.current
      if (anchor?.key === key) {
        // Same open card, same screen size: keep the button exactly where it is.
        setGoogleMapsButtonCenterY((current) => (current === anchor.y ? current : anchor.y))
        return
      }
      measureCenter()
    }
    const scheduleMeasure = () => {
      if (measureTimer != null) window.clearTimeout(measureTimer)
      measureTimer = window.setTimeout(() => {
        sessionAnchorRef.current = null
        measureCenter()
      }, 150)
    }

    measureFrame = window.requestAnimationFrame(placeButton)
    window.addEventListener('resize', scheduleMeasure)
    window.addEventListener('orientationchange', scheduleMeasure)
    return () => {
      if (measureFrame != null) window.cancelAnimationFrame(measureFrame)
      if (measureTimer != null) window.clearTimeout(measureTimer)
      window.removeEventListener('resize', scheduleMeasure)
      window.removeEventListener('orientationchange', scheduleMeasure)
    }
  }, [
    selectedId,
    showGoogleMapsButton,
    shouldCenterGoogleMapsButtonInPortrait,
    isVisible,
    closing,
  ])
  const commercialLabelType = getRestaurantCommercialLabelType(selected)
  const commercialLabel = t(getRestaurantCommercialLabel(commercialLabelType))
  const ratingSummary = summary?.store_id === selected?.partnership_id
    ? summary
    : null
  const reviewCount = ratingSummary?.review_count ?? 0
  const reviewBoxType = getReviewBoxType(selected)
  const placeCriteria = getPlaceReviewCriteria(selected)
  const scrapBoard = isScrapReviewBox(reviewBoxType)
    ? normalizeScrapBoard(storedScrapBoard, { prefix: SCRAP_IMAGE_PREFIX })
    : null
  const scrapFullscreenOpen = Boolean(scrapBoard && scrapFullscreenId === selected.id && !isCollapsed)
  // A tap on the 낙서장 opens it full screen (scrolling and pinching do not).
  const scrapOpenProps = {
    role: 'button',
    tabIndex: 0,
    'aria-label': t('낙서장 크게 보기'),
    onClick: () => setScrapFullscreenId(selected.id),
    onKeyDown: (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        setScrapFullscreenId(selected.id)
      }
    },
  }
  const averageRating = ratingSummary?.average_rating ?? 0
  const usullangStarCount = Math.max(
    0,
    Math.min(3, Number(selected.usullang_star_count) || 0),
  )
  const showUsullangStars = selected.show_usullang_stars === true

  // treat empty / whitespace / HTML-only as empty (no ※)
  const rawTerms = selected.discount_terms ?? ''
  const cleanedTerms = rawTerms
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, '')
    .replace(/\s/g, '')
  const discountTerms = cleanedTerms ? selected.discount_terms : null

  const currentCardHeight = cardHeight || MIN_HEIGHT
  const sheetRestingOffset = Math.max(0, MAX_HEIGHT - currentCardHeight)
  const fixedButtonHiddenOffset = Math.max(
    0,
    MAX_HEIGHT * 1.1 - sheetRestingOffset,
  )
  const sheetTranslateY = closing || !isVisible
    ? '110%'
    : `${sheetRestingOffset}px`

  const sheetStyle = {
    height: MAX_HEIGHT + 'px',
    transform: closing
      ? 'translateY(110%)'
      : `translateY(${sheetTranslateY})`,
    transition: isDragging
      ? 'none'
      : 'transform 0.35s cubic-bezier(0.4,0,0.2,1), border-radius 0.35s cubic-bezier(0.4,0,0.2,1)',
    willChange: 'transform',
  }

  const handleReviewBoxTouchStart = (event) => {
    if (event.touches.length > 1 || event.target.closest?.('.spot-card-scrap-scroller[data-zoomed="true"]')) {
      reviewBoxTouchStartRef.current = null
      return
    }
    reviewBoxTouchStartRef.current = {
      x: event.touches[0].clientX,
      y: event.touches[0].clientY,
      axis: null,
    }
  }

  const handleReviewBoxTouchMove = (event) => {
    const touchStart = reviewBoxTouchStartRef.current
    if (!touchStart) return

    const distanceX = event.touches[0].clientX - touchStart.x
    const distanceY = event.touches[0].clientY - touchStart.y
    const absX = Math.abs(distanceX)
    const absY = Math.abs(distanceY)

    if (!touchStart.axis && Math.max(absX, absY) > 8) {
      // Diagonal gestures stay vertical; only a clearly horizontal gesture
      // can switch review panels.
      touchStart.axis = absX > absY * 1.5 ? 'x' : 'y'
    }

    if (touchStart.axis === 'x') {
      event.preventDefault()
      event.stopPropagation()
    }
  }

  const handleReviewBoxTouchEnd = (event) => {
    if (reviewBoxTouchStartRef.current == null) return

    const distanceX = event.changedTouches[0].clientX - reviewBoxTouchStartRef.current.x
    if (reviewBoxTouchStartRef.current.axis === 'x') {
      event.stopPropagation()
      if (distanceX < -40) setReviewBoxPanel('notes')
      if (distanceX > 40) setReviewBoxPanel('guide')
    }
    reviewBoxTouchStartRef.current = null
  }

  const guideContent = (selected.one_line_review || showUsullangStars) && (!isTallCollapsed || !hasImages) && (
    <div
      className="spot-card-review-guide-content mb-3"
      style={{ marginTop: spotCardHeightMode === 'full' ? 8 : speechBubbleGapPx }}
    >
      <div className="spot-card-landscape-usullang">
        <p className="mb-2 flex items-center text-left text-xs font-semibold text-gray-500">
          {t('우슐랭')}
          <InfoTip label={t('우슐랭')}>{t('UvA-IN 운영진이 직접 매긴 평가입니다.')}</InfoTip>
        </p>
        {spotCardHeightMode === 'full' && showUsullangStars && (
          <div
            className="spot-card-compact-stars mb-6 flex items-center justify-center gap-3 text-orange-500"
            aria-label={t('우슐랭 별 {usullangStarCount}개', { usullangStarCount })}
          >
            {Array.from({ length: 3 }).map((_, index) => (
              <StarFour
                key={index}
                size={66}
                weight={index < usullangStarCount ? 'fill' : 'regular'}
                color={
                  index < usullangStarCount
                    ? '#f97316'
                    : darkMode
                      ? DARK_MUTED_ACCENT
                      : '#d1d5db'
                }
              />
            ))}
          </div>
        )}
      </div>
      {selected.one_line_review && (
        <div className="spot-card-landscape-speech-bubble relative grid w-full">
          <SpeechBubbleShape />
          <div
            className="spot-card-landscape-speech-overlay relative col-start-1 row-start-1 flex min-w-0 items-center justify-center px-6 sm:px-8 md:px-10"
            style={{ margin: '1.74% 8% 2.6%' }}
          >
            <RichText
              text={selected.one_line_review}
              className="spot-card-landscape-speech-text block max-w-full break-keep py-[3px] text-center text-[clamp(12px,3.2vw,16px)] font-semibold leading-tight text-white [overflow-wrap:anywhere]"
            />
          </div>
        </div>
      )}
    </div>
  )

  return (
    <>
      {lightboxIndex !== null && (
        <Lightbox
          imgs={imgs}
          startIndex={lightboxIndex}
          placeName={selected.name}
          onClose={() => setLightboxIndex(null)}
        />
      )}

      <div
        ref={cardRef}
        role="region"
        aria-label={selected.name}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing || closing) return
          // Dialogs opened from the card are portals: their Escape is theirs.
          if (!cardRef.current?.contains(event.target)) return
          if (event.target.closest?.('.info-tip-button[aria-expanded="true"]')) return
          event.preventDefault()
          triggerClose()
        }}
        className="spot-card-sheet absolute bottom-0 left-0 right-0 bg-white outline-none"
        data-resting-offset={sheetRestingOffset}
        style={{
          ...sheetStyle,
          zIndex: 1000,
          boxShadow: '0 -4px 24px rgba(0,0,0,0.13)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          borderTopLeftRadius: isMax ? 0 : SHEET_RADIUS,
          borderTopRightRadius: isMax ? 0 : SHEET_RADIUS,
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onWheel={(e) => {
          const landscapeReviewGuide = e.target.closest?.('.spot-card-landscape-review-guide')
          const canScrollLandscapeGuide = Boolean(
            landscapeReviewGuide &&
            isLandscapeExpandedSpotCard &&
            ((e.deltaY > 0 && landscapeReviewGuide.scrollTop + landscapeReviewGuide.clientHeight < landscapeReviewGuide.scrollHeight - 1) ||
              (e.deltaY < 0 && landscapeReviewGuide.scrollTop > 0)),
          )
          if (canScrollLandscapeGuide) return

          const scrapScroller = e.target.closest?.('.spot-card-scrap-scroller')
          if (
            scrapScroller &&
            ((e.deltaY > 0 && scrapScroller.scrollTop + scrapScroller.clientHeight < scrapScroller.scrollHeight - 1) ||
              (e.deltaY < 0 && scrapScroller.scrollTop > 0))
          ) return

          const scrollableContent = e.target.closest?.('.spot-card-expanded-content')
          const canScrollContent = Boolean(
            scrollableContent &&
            spotCardHeightMode === 'full' &&
            !isCollapsed &&
            viewportMatches({ orientation: 'portrait' }) &&
            ((e.deltaY > 0 && scrollableContent.scrollTop + scrollableContent.clientHeight < scrollableContent.scrollHeight - 1) ||
              (e.deltaY < 0 && scrollableContent.scrollTop > 0)),
          )
          if (canScrollContent) return

          if (spotCardHeightMode !== 'full') {
            if (e.deltaY < 0) triggerClose()
          } else {
            if (e.deltaY > 0) snapTo(MAX_HEIGHT)
            else if (e.deltaY < 0) {
              if (cardHeight >= MAX_HEIGHT * 0.85) snapTo(MIN_HEIGHT)
              else triggerClose()
            }
          }
        }}
      >
        {/* Drag handle */}
        <button
          type="button"
          aria-label={spotCardHeightMode === 'full' ? t('장소 상세 정보') : t('장소 정보 닫기')}
          aria-expanded={spotCardHeightMode === 'full' ? !isCollapsed : undefined}
          onClick={() => {
            if (spotCardHeightMode !== 'full') triggerClose()
            else snapTo(isCollapsed ? MAX_HEIGHT : MIN_HEIGHT)
          }}
          className="spot-card-handle flex w-full justify-center pt-2.5 pb-2 flex-shrink-0"
        >
          <span className="block w-10 h-1 bg-gray-300 rounded-full" />
        </button>

        <div
          ref={contentRef}
          className={
            'flex-1 px-5 ' +
            (spotCardHeightMode === 'full' && !isCollapsed
              ? 'spot-card-expanded-content'
              : '') +
            (isLandscapeFullMode
              ? ` spot-card-landscape-expanded-content${isLandscapeExpandedSpotCard ? ' is-expanded' : ''}`
              : '')
          }
          style={{
            overflowY: 'hidden',
            // Crossfade when switching markers (see SpotCard wrapper).
            opacity: contentVisible ? 1 : 0,
            transition: `opacity ${contentVisible ? 220 : CONTENT_FADE_MS}ms ease`,
          }}
        >
          {/* ?? Place info ?? */}
          <div className="spot-card-place-info pt-1 pb-3">
            {/* Store name */}
            <div className="flex items-center gap-2">
              <p className={`spot-card-title font-semibold text-gray-900 ${isTitleClamped ? 'is-clamped' : ''}`}>
                {selected.name}
              </p>
            </div>
            {spotCardHeightMode === 'full' && showRating && (
              <div className="flex items-center gap-1 mt-1">
                <StarDisplay
                  averageRating={averageRating}
                  showWhenZero
                  showAverage={reviewCount > 0}
                  darkMode={darkMode}
                />
                <span className="text-xs text-gray-400">({reviewCount})</span>
              </div>
            )}

            {/* Description, discount, address */}
            {selected.description && (
              <RichText
                text={selected.description}
                className="text-xs text-gray-500 mt-1 block"
              />
            )}

            {selected.discount_info && (
              <p className="text-xs text-orange-500 mt-1 flex items-center gap-1">
                <Ticket size={14} weight="fill" color="#FF5252" />
                <RichText text={selected.discount_info} />
              </p>
            )}

            {discountTerms && (
              <p className="text-xs text-gray-800 mt-0.5">
                ※ <RichText text={discountTerms} />
              </p>
            )}

            {selected.address && (
              <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                <MapPin size={12} weight="fill" />
                {selected.address}
              </p>
            )}
          </div>

          {/* Keep photos mounted so expansion only changes opacity, not layout. */}
          {spotCardHeightMode === 'full' && <div className="spot-card-photos">
            {hasImages ? (
              <div className="spot-card-short-photo-strip mb-2">
                <ImageThumbnails
                  imgs={imgs}
                  onTap={(i) => setLightboxIndex(i)}
                  darkMode={darkMode}
                  placeName={selected.name}
                />
              </div>
            ) : (
              <div
                className="spot-card-short-photo-placeholder mb-3 flex flex-col items-center justify-center gap-2 rounded-xl bg-gray-100"
                style={{ width: '100px', height: '125px' }}
                aria-label={t('이미지 없음')}
              >
                <ImageIcon size={30} weight="regular" className="text-gray-400" />
                <span className="text-xs text-gray-400">{t('사진 없음')}</span>
              </div>
            )}
          </div>}

          <div className={shouldUseLandscapeExpandedLayout ? 'spot-card-landscape-expanded-grid' : ''}>
            {/* Review box: swipe left for member notes. */}
            {spotCardHeightMode === 'full' && !isTallCollapsed && (
              <section
                className={`relative mt-6 mb-3 flex h-[380px] flex-col overflow-hidden rounded-2xl border border-gray-100 bg-gray-50 transition-all duration-300 ease-out ${shouldUseLandscapeExpandedLayout ? `spot-card-landscape-review-box ${isCollapsed ? 'is-collapsed' : 'is-expanded'}` : ''}`}
                aria-label={t('리뷰 박스')}
                data-info-tip-bounds
                onTouchStart={handleReviewBoxTouchStart}
                onTouchMove={handleReviewBoxTouchMove}
                onTouchEnd={handleReviewBoxTouchEnd}
                style={{
                  opacity: isCollapsed ? 0 : 1,
                  transform: isCollapsed
                    ? 'translateY(8px)'
                    : 'translateY(0)',
                  visibility: isCollapsed ? 'hidden' : 'visible',
                  pointerEvents: isCollapsed ? 'none' : 'auto',
                  transitionProperty: 'opacity, transform, visibility',
                  transitionDuration: isLandscapeFullMode && isCollapsed
                    ? '60ms, 60ms, 0s'
                    : '300ms, 300ms, 0s',
                  transitionDelay: isCollapsed
                    ? `0s, 0s, ${isLandscapeFullMode ? '60ms' : '300ms'}`
                    : '0s',
                }}
              >
              <div
                className="slide-motion flex min-h-0 w-[200%] flex-1 transition-transform duration-300 ease-out"
                style={{
                  transform: reviewBoxPanel === 'notes'
                    ? 'translateX(-50%)'
                    : 'translateX(0)',
                }}
              >
                {reviewBoxType === REVIEW_BOX_TYPES.SCRAP ? (
                  <div
                    inert={reviewBoxPanel !== 'guide'}
                    className="spot-card-scrap-panel relative w-1/2 flex-shrink-0 cursor-pointer overflow-hidden"
                    {...scrapOpenProps}
                  >
                    <ScrapBoardViewer board={scrapBoard} darkMode={darkMode} placeName={selected.name} />
                    <span className="scrap-pill pointer-events-none absolute left-2.5 top-2.5 z-10 flex items-center gap-1 px-[11px] py-[5px] text-xs font-semibold">{t('낙서장')}<ArrowsOutSimple size={11} weight="bold" aria-hidden="true" /></span>
                  </div>
                ) : reviewBoxType === REVIEW_BOX_TYPES.SCRAP_RATING ? (
                  <div inert={reviewBoxPanel !== 'guide'} className="spot-card-scrap-panel flex w-1/2 flex-shrink-0 flex-col overflow-hidden">
                    <div className="relative min-h-0 flex-1 cursor-pointer overflow-hidden" {...scrapOpenProps}>
                      <ScrapBoardViewer board={scrapBoard} darkMode={darkMode} placeName={selected.name} />
                      <span className="scrap-pill pointer-events-none absolute left-2.5 top-2.5 z-10 flex items-center gap-1 px-[11px] py-[5px] text-xs font-semibold">{t('낙서장')}<ArrowsOutSimple size={11} weight="bold" aria-hidden="true" /></span>
                    </div>
                    <div className="spot-card-landscape-member-evaluation flex-shrink-0 px-4">
                      <TagBarChart
                        tagCounts={ratingSummary?.tag_counts}
                        reviewCount={reviewCount}
                        criteria={placeCriteria}
                      />
                    </div>
                  </div>
                ) : (
                <div inert={reviewBoxPanel !== 'guide'} className="spot-card-review-guide w-1/2 flex-shrink-0 px-4 pt-1">
                  {guideContent}
                  <div className="spot-card-landscape-member-evaluation">
                    <TagBarChart
                      tagCounts={ratingSummary?.tag_counts}
                      reviewCount={reviewCount}
                      criteria={placeCriteria}
                    />
                  </div>
                </div>
                )}
                <div inert={reviewBoxPanel !== 'notes'} className={`w-1/2 flex-shrink-0 px-4 ${reviewBoxType === REVIEW_BOX_TYPES.SCRAP ? 'pb-10' : ''}`}>
                  {reviewAudience === 'member' ? (
                    <GoodToKnowNotesPanel
                      restaurantId={selected.id}
                      userId={currentUserId}
                      userEmail={currentUserEmail}
                      username={currentUsername}
                      canComment={canComment}
                      isAdmin={isAdmin}
                      mutedAccentColor={darkMode ? DARK_MUTED_ACCENT : undefined}
                    />
                  ) : (
                    <div className="flex h-full min-h-0 flex-col py-3">
                      <p className="text-xs font-semibold text-gray-500">{t('가본 사람 한마디')}</p>
                      <div className="flex min-h-0 flex-1 items-center justify-center px-4">
                        <p className="text-center text-xs leading-relaxed text-gray-400">
                          {t('로그인하면 가본 사람 한마디를 읽고 작성할 수 있습니다')}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                aria-label={reviewBoxPanel === 'guide' ? t('가본 사람 한마디 보기') : t('첫 번째 장 보기')}
                onClick={() => setReviewBoxPanel(reviewBoxPanel === 'guide' ? 'notes' : 'guide')}
                className={reviewBoxType === REVIEW_BOX_TYPES.SCRAP
                  ? "spot-card-review-pagination spot-card-review-pagination-floating scrap-pill after:absolute after:-inset-1 after:content-[''] absolute bottom-2.5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 px-2.5 py-1.5"
                  : 'spot-card-review-pagination relative z-10 flex w-full flex-shrink-0 justify-center gap-1.5 bg-gray-50 pb-4 pt-4'}
              >
                <span className={
                  'h-1.5 rounded-full transition-all ' +
                  (reviewBoxPanel === 'guide' ? 'w-4 bg-orange-500' : 'w-1.5 bg-gray-300')
                } />
                <span className={
                  'h-1.5 rounded-full transition-all ' +
                  (reviewBoxPanel === 'notes' ? 'w-4 bg-orange-500' : 'w-1.5 bg-gray-300')
                } />
              </button>
              </section>
            )}
            {scrapFullscreenOpen && (
              <ScrapBoardFullscreen
                board={scrapBoard}
                placeName={selected.name}
                darkMode={darkMode}
                onClose={() => setScrapFullscreenId(null)}
              />
            )}
          </div>

          {/* Compact cards show neither 우슐랭 stars nor the one-line review;
              both appear only on full cards (guideContent above). */}

          {/* 임원 리뷰 */}
          {spotCardHeightMode !== 'full' && !isTallCollapsed && (selected.review || selected.reviewer_name) && (
            <div className="pb-4">
              <div className="pt-3">
                <p className="mb-1.5 text-xs font-semibold text-gray-500">
                  {t('임원 추천 메뉴')}
                </p>
                {selected.review && (
                  <RichText
                    text={selected.review}
                    className="block pl-4 text-xs text-gray-600"
                  />
                )}
                {selected.reviewer_name && (
                  <p className="mt-0.5 pl-4 text-xs text-gray-400">
                    {'— ' + selected.reviewer_name}
                  </p>
                )}
              </div>
            </div>
          )}

          <div ref={compactTextEndRef} style={{ height: googleMapsReservedSpace }} />
        </div>

      </div>

      {/* LEG-07: 할인 제공 / 유료 광고 badge on the map just above the card's
          top-left corner, styled exactly like the badge under the map marker.
          It moves with the sheet and shows only while the card is collapsed. */}
      {commercialLabel && (
        <div
          className="spot-card-label-anchor absolute bottom-0 left-0 right-0 pointer-events-none"
          aria-hidden="true"
          style={{
            height: MAX_HEIGHT + 'px',
            transform: sheetStyle.transform,
            transition: sheetStyle.transition,
            zIndex: 1000,
          }}
        >
          <span
            key={selectedId}
            className="spot-card-commercial-label spot-card-fade-in absolute"
            style={{
              ...getCommercialLabelStyle(commercialLabelType, darkMode, 'card'),
              left: 16,
              bottom: 'calc(100% + 8px)',
              opacity: isCollapsed && isVisible && !closing && contentVisible ? 1 : 0,
              transition: `opacity ${contentVisible ? 220 : CONTENT_FADE_MS}ms ease`,
            }}
          >
            {commercialLabel}
          </span>
        </div>
      )}

      {/* Fixed outside the moving sheet so it remains in one place over the SpotCard. */}
      {showGoogleMapsButton && (
        <div
          ref={googleMapsButtonRef}
          className={
            'spot-card-google-maps-button fixed left-0 right-0 pointer-events-none flex justify-center ' +
            (shouldShowGoogleMapsButton ? 'opacity-100' : 'opacity-0')
          }
          style={{
            // Same timing as the sheet, so the button slides up and down with it.
            transition: isDragging
              ? 'opacity 0.2s ease'
              : 'transform 0.35s cubic-bezier(0.4,0,0.2,1), opacity 0.2s ease, top 0.25s ease',
            ...(buttonAnchorY == null
              ? { bottom: 'calc(env(safe-area-inset-bottom) + 115px)' }
              : { top: `${buttonAnchorY}px`, bottom: 'auto' }),
            zIndex: 1020,
            transform:
              closing || !isVisible
                ? buttonAnchorY == null
                  ? `translateY(${fixedButtonHiddenOffset}px)`
                  : `translateY(calc(-50% + ${fixedButtonHiddenOffset}px))`
                : buttonAnchorY == null
                  ? 'translateY(0)'
                  : 'translateY(-50%)',
            willChange: 'opacity, transform',
          }}
        >
            <a
              href={
                'https://www.google.com/maps/search/?api=1&query=' +
                encodeURIComponent(
                  (selected.registered_name || selected.name) + ' ' + (selected.address || ''),
                )
              }
              target="_blank"
              rel="noopener noreferrer"
              className={
                'bg-orange-500 text-white text-xs font-medium px-4 py-2.5 rounded-full shadow-lg flex items-center gap-1.5 ' +
                (shouldShowGoogleMapsButton ? 'pointer-events-auto' : 'pointer-events-none')
              }
              onTouchStart={(e) => e.stopPropagation()}
            >
              <MapPin size={14} weight="fill" />
              {t('Google Maps에서 열기')}
            </a>
        </div>
      )}
    </>
  )
}

