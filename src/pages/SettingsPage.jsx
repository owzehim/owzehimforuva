// src/pages/SettingsPage.jsx
import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import LoadingIndicator from '../components/LoadingIndicator'
import { Bug, Camera, CaretLeft, CaretRight, Check, CircleNotch, DownloadSimple, FileText, Lock, Palette, PencilSimpleLine, Question, SignOut, UserCircle, X } from '@phosphor-icons/react'
import Cropper from 'react-easy-crop'
import ThemeToggle from '../components/ThemeToggle'
import { getMemberAvatarSeed, getPastelColor } from '../lib/avatarColor'
import { createProfileImageSignedUrl } from '../lib/profileImageStorage'
import { legalDocuments } from '../content/legalDocuments'
import { hasAdminRole } from '../lib/adminRoles'
import AdminBadge from '../components/AdminBadge'
import { useModalFocus } from '../hooks/useModalFocus'
import { deleteAccountWithPassword } from '../api/authRepository'
import CaptchaChallenge from '../components/CaptchaChallenge'
import BugReportDialog from '../components/BugReportDialog'
import { isCaptchaEnabled } from '../lib/captcha'

const GROUP_CLASS = 'divide-y divide-gray-200 overflow-hidden rounded-2xl border border-gray-100 bg-gray-50 dark:divide-[#2c2c2e] dark:border-[#2c2c2e] dark:bg-[#1c1c1e]'

/** One line in a settings group. `opens` adds the arrow of rows that lead somewhere. */
function SettingsRow({ icon: Icon, label, onClick, opens = false, busy = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="flex min-h-[52px] w-full items-center gap-3 px-4 py-3 text-left text-[15px] font-medium text-gray-900 outline-none active:bg-gray-200 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-400 disabled:opacity-60 dark:text-white dark:active:bg-[#2c2c2e]"
    >
      {busy
        ? <CircleNotch size={21} className="flex-shrink-0 animate-spin text-gray-500 dark:text-gray-400" aria-hidden="true" />
        : <Icon size={21} className="flex-shrink-0 text-gray-500 dark:text-gray-400" aria-hidden="true" />}
      <span className="min-w-0 flex-1">{label}</span>
      {opens && <CaretRight size={15} weight="bold" className="flex-shrink-0 text-gray-400 dark:text-gray-600" aria-hidden="true" />}
    </button>
  )
}

function isValidUsername(value) {
  const normalized = value.trim().normalize('NFKC').toLowerCase()
  const compact = normalized.replace(/_+/g, '')
  const reserved = /(admin|administrator|moderator|support|uvain|운영|관리|익명)/u

  return normalized.length >= 2
    && normalized.length <= 20
    && /^[a-z0-9_가-힣]+$/u.test(normalized)
    && !reserved.test(compact)
    && compact !== 'mod'
}

// ─── Image helpers ────────────────────────────────────────────────────────────

async function compressImage(file, maxWidth = 600, maxHeight = 600, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onerror = (err) => { URL.revokeObjectURL(url); reject(err) }
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        let { width, height } = img
        const ratio = Math.min(maxWidth / width, maxHeight / height, 1)
        width = Math.round(width * ratio)
        height = Math.round(height * ratio)
        canvas.width = width
        canvas.height = height
        canvas.getContext('2d').drawImage(img, 0, 0, width, height)
        canvas.toBlob((blob) => {
          URL.revokeObjectURL(url)
          if (!blob) { reject(new Error('Failed to compress image')); return }
          resolve(blob)
        }, 'image/jpeg', quality)
      } catch (e) { URL.revokeObjectURL(url); reject(e) }
    }
    img.src = url
  })
}

async function getCroppedImgAsBlob(imageSrc, pixelCrop) {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = imageSrc
  await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject })
  const canvas = document.createElement('canvas')
  canvas.width = pixelCrop.width
  canvas.height = pixelCrop.height
  canvas.getContext('2d').drawImage(img, pixelCrop.x, pixelCrop.y, pixelCrop.width, pixelCrop.height, 0, 0, pixelCrop.width, pixelCrop.height)
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) { reject(new Error('Canvas is empty')); return }
      resolve(blob)
    }, 'image/jpeg', 0.95)
  })
}

// ─── Page component ───────────────────────────────────────────────────────────

export default function SettingsPage() {
  const navigate = useNavigate()
  const [member, setMember] = useState(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false)
  const [exportingData, setExportingData] = useState(false)
  const [exportDataError, setExportDataError] = useState('')
  const [privacyPolicyOpen, setPrivacyPolicyOpen] = useState(false)
  const [bugReportOpen, setBugReportOpen] = useState(false)
  const [deleteAccountPassword, setDeleteAccountPassword] = useState('')
  const [deleteCaptchaToken, setDeleteCaptchaToken] = useState('')
  const [deleteCaptchaResetKey, setDeleteCaptchaResetKey] = useState(0)
  const [deleteAccountLoading, setDeleteAccountLoading] = useState(false)
  const [deleteAccountError, setDeleteAccountError] = useState('')
  const [usernameEditing, setUsernameEditing] = useState(false)
  const [usernameDraft, setUsernameDraft] = useState('')
  const [usernameSaving, setUsernameSaving] = useState(false)
  const [usernameError, setUsernameError] = useState('')
  const [isAdminUser, setIsAdminUser] = useState(false)
  const fileInputRef = useRef(null)

  const [cropImageSrc, setCropImageSrc] = useState(null)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null)
  const [cropModalOpen, setCropModalOpen] = useState(false)
  const deleteDialogRef = useRef(null)
  const privacyDialogRef = useRef(null)
  const cropDialogRef = useRef(null)
  const closeDeleteAccountDialog = () => {
    setDeleteAccountOpen(false)
    setDeleteAccountPassword('')
    setDeleteCaptchaToken('')
  }
  const handleDeleteDialogKeyDown = useModalFocus(
    deleteDialogRef,
    closeDeleteAccountDialog,
    { enabled: deleteAccountOpen, closeOnEscape: !deleteAccountLoading },
  )
  const handlePrivacyDialogKeyDown = useModalFocus(
    privacyDialogRef,
    () => setPrivacyPolicyOpen(false),
    { enabled: privacyPolicyOpen },
  )
  const handleCropDialogKeyDown = useModalFocus(
    cropDialogRef,
    () => {
      setCropModalOpen(false)
      setCropImageSrc(null)
      setCroppedAreaPixels(null)
    },
    { enabled: cropModalOpen && Boolean(cropImageSrc), closeOnEscape: !uploading },
  )

  useEffect(() => {
    const load = async () => {
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (userError || !user) { navigate('/login'); return }
      const [{ data: memberData, error: memberError }, adminRole] = await Promise.all([
        supabase.from('members').select('*').eq('user_id', user.id).maybeSingle(),
        hasAdminRole(user.id),
      ])
      if (memberError) console.error('load member error:', memberError)
      const memberWithSignedImage = memberData?.profile_image_url
        ? { ...memberData, profile_image_url: await createProfileImageSignedUrl(memberData.profile_image_url) }
        : memberData
      setMember(memberWithSignedImage || null)
      setIsAdminUser(adminRole)
      setLoading(false)
    }
    load()
  }, [navigate])

  useEffect(() => {
    const edgeWidth = 30
    let touchStartX = 0
    let touchStartY = 0
    let startedAtHorizontalEdge = false
    const root = document.documentElement
    const body = document.body
    const previousRootOverscrollX = root.style.overscrollBehaviorX
    const previousBodyOverscrollX = body.style.overscrollBehaviorX

    root.style.overscrollBehaviorX = 'none'
    body.style.overscrollBehaviorX = 'none'

    const handleTouchStart = (event) => {
      if (event.touches.length !== 1) {
        startedAtHorizontalEdge = false
        return
      }

      const touch = event.touches[0]
      touchStartX = touch.clientX
      touchStartY = touch.clientY
      startedAtHorizontalEdge =
        touchStartX <= edgeWidth ||
        touchStartX >= window.innerWidth - edgeWidth
    }

    const handleTouchMove = (event) => {
      if (!startedAtHorizontalEdge || event.touches.length !== 1) return

      const touch = event.touches[0]
      const horizontalDistance = Math.abs(touch.clientX - touchStartX)
      const verticalDistance = Math.abs(touch.clientY - touchStartY)

      if (horizontalDistance > verticalDistance) event.preventDefault()
    }

    const handleTouchEnd = () => {
      startedAtHorizontalEdge = false
    }

    document.addEventListener('touchstart', handleTouchStart, { passive: true })
    document.addEventListener('touchmove', handleTouchMove, { passive: false })
    document.addEventListener('touchend', handleTouchEnd, { passive: true })
    document.addEventListener('touchcancel', handleTouchEnd, { passive: true })

    return () => {
      root.style.overscrollBehaviorX = previousRootOverscrollX
      body.style.overscrollBehaviorX = previousBodyOverscrollX
      document.removeEventListener('touchstart', handleTouchStart)
      document.removeEventListener('touchmove', handleTouchMove)
      document.removeEventListener('touchend', handleTouchEnd)
      document.removeEventListener('touchcancel', handleTouchEnd)
    }
  }, [])

  // GDPR-04: download a copy of the member's own data as a JSON file.
  const handleExportData = async () => {
    if (exportingData) return
    setExportingData(true)
    setExportDataError('')
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('export-my-data', { body: {} })
      if (invokeError || !data?.success || !data.export) {
        let message = '내 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'
        try {
          const body = await invokeError?.context?.clone?.().json()
          if (typeof body?.message === 'string') message = body.message
        } catch {
          // Keep the generic message.
        }
        setExportDataError(message)
        return
      }
      const blob = new Blob([JSON.stringify(data.export, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `uvain-my-data-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch {
      setExportDataError('내 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.')
    } finally {
      setExportingData(false)
    }
  }

  const handleLogout = async () => {
    navigate('/public', { replace: true })
    await supabase.auth.signOut({ scope: 'local' })
  }

  const handleDeleteAccount = async (event) => {
    event.preventDefault()
    setDeleteAccountError('')
    if (!deleteAccountPassword) {
      setDeleteAccountError('확인을 위해 비밀번호를 입력하세요.')
      return
    }

    setDeleteAccountLoading(true)
    try {
      const { data, error: deleteError } = await deleteAccountWithPassword(deleteAccountPassword, deleteCaptchaToken)

      if (deleteError || !data?.success) {
        let message = data?.message || deleteError?.message || '계정을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.'
        try {
          const response = deleteError?.context
          if (response && typeof response.json === 'function') {
            const responseBody = await response.json()
            if (responseBody?.message) message = responseBody.message
          }
        } catch {
          // Keep the generic message when the Edge Function response is unavailable.
        }
        throw new Error(message)
      }

      setDeleteAccountPassword('')
      await supabase.auth.signOut({ scope: 'local' })
      navigate('/login', { replace: true })
    } catch (deleteError) {
      setDeleteAccountError(deleteError.message || '계정을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.')
      setDeleteAccountLoading(false)
    } finally {
      setDeleteCaptchaToken('')
      setDeleteCaptchaResetKey((key) => key + 1)
    }
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError('')
    const reader = new FileReader()
    reader.onload = () => {
      setCropImageSrc(reader.result)
      setCrop({ x: 0, y: 0 })
      setZoom(1)
      setCropModalOpen(true)
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const handleCropConfirm = async () => {
    if (!member || !cropImageSrc || !croppedAreaPixels) return
    setUploading(true)
    setError('')
    try {
      const croppedBlob = await getCroppedImgAsBlob(cropImageSrc, croppedAreaPixels)
      const compressed = await compressImage(croppedBlob, 600, 600, 0.7)
      const filePath = `avatars/${member.user_id}.jpg`
      const { error: uploadError } = await supabase.storage
        .from('profile-images').upload(filePath, compressed, { contentType: 'image/jpeg', upsert: true })
      if (uploadError) throw uploadError
      const signedUrl = await createProfileImageSignedUrl(filePath)
      if (!signedUrl) throw new Error('Could not create a profile image URL')
      const { error: updateError } = await supabase
        .from('members').update({ profile_image_url: filePath }).eq('user_id', member.user_id)
      if (updateError) throw updateError

      setMember((prev) => prev ? { ...prev, profile_image_url: signedUrl } : prev)
      setCropModalOpen(false)
      setCropImageSrc(null)
      setCroppedAreaPixels(null)
    } catch (err) {
      console.error(err)
      setError('프로필 사진 변경 중 오류가 발생했습니다.')
    } finally {
      setUploading(false)
    }
  }

  const handleDeleteProfileImage = async () => {
    if (!member) return
    setError('')
    setUploading(true)
    try {
      const filePath = `avatars/${member.user_id}.jpg`
      const { error: removeError } = await supabase.storage.from('profile-images').remove([filePath])
      if (removeError) throw removeError
      const { error: updateError } = await supabase
        .from('members').update({ profile_image_url: null }).eq('id', member.id)
      if (updateError) throw updateError

      setMember((prev) => prev ? { ...prev, profile_image_url: null } : prev)
    } catch (err) {
      console.error(err)
      setError('프로필 사진 삭제 중 오류가 발생했습니다.')
    } finally {
      setUploading(false)
    }
  }

  const handleUsernameEditStart = () => {
    setUsernameDraft(member?.username || '')
    setUsernameError('')
    setUsernameEditing(true)
  }

  const handleUsernameEditCancel = () => {
    setUsernameDraft('')
    setUsernameError('')
    setUsernameEditing(false)
  }

  const handleUsernameSave = async () => {
    if (!member || usernameSaving) return

    const trimmedUsername = usernameDraft.trim()
    setUsernameError('')

    if (trimmedUsername && !isValidUsername(trimmedUsername)) {
      setUsernameError('2-20자, 영문·숫자·한글·밑줄만 사용할 수 있으며 운영진 관련 단어는 사용할 수 없습니다.')
      return
    }

    setUsernameSaving(true)
    try {
      const { error: updateError } = await supabase
        .from('members')
        .update({ username: trimmedUsername || null })
        .eq('id', member.id)

      if (updateError) throw updateError


      setMember((prev) => prev ? { ...prev, username: trimmedUsername || null } : prev)
      setUsernameEditing(false)
      setUsernameDraft('')
    } catch (err) {
      console.error(err)
      if (err?.code === '23505' || String(err?.message || '').toLowerCase().includes('duplicate')) {
        setUsernameError('중복된 닉네임 입니다')
      } else {
        setUsernameError('사용자 이름 저장 중 오류가 발생했습니다.')
      }
    } finally {
      setUsernameSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-white dark:bg-[#121212]">
        <LoadingIndicator fullScreen />
      </div>
    )
  }

  const hasProfileImage = !!member?.profile_image_url
  const avatarSeed = getMemberAvatarSeed(member)
  const pastelBg = getPastelColor(avatarSeed)
  const koreanDisplayName = [
    member?.last_name_korean || member?.last_name_ko,
    member?.first_name_korean || member?.first_name_ko,
  ]
    .map((namePart) => namePart?.trim())
    .filter(Boolean)
    .join('')
  const englishDisplayName = [member?.first_name, member?.last_name]
    .map((namePart) => namePart?.trim())
    .filter(Boolean)
    .join(' ')
  const displayName = koreanDisplayName || englishDisplayName
  const username = member?.username?.trim()
  const usernameDisplay = username || 'Username'

  return (
    <div
      className="settings-page phone-app-shell flex flex-col bg-white no-highlight-zone dark:bg-[#121212]"
      style={{
        height: '100dvh',
        minHeight: 0,
        overflow: 'hidden',
        WebkitTapHighlightColor: 'transparent',
      }}
    >
      <style>{`
        .no-highlight-zone,
        .no-highlight-zone * {
          -webkit-tap-highlight-color: transparent;
        }
        @media (orientation: landscape) {
          .settings-page {
            position: fixed !important;
            inset: 0 !important;
            top: 0 !important;
            width: 100vw !important;
            height: 100dvh !important;
            min-height: 100dvh !important;
            overflow: hidden !important;
          }
          .settings-header {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            width: 100% !important;
            height: calc(env(safe-area-inset-top, 0px) + 56px) !important;
            min-height: calc(env(safe-area-inset-top, 0px) + 56px) !important;
            padding: 0 !important;
          }
          .settings-back-button {
            top: 6px !important;
            left: max(14px, calc(env(safe-area-inset-left, 0px) + 8px)) !important;
          }
          .settings-content {
            position: absolute !important;
            top: calc(env(safe-area-inset-top, 0px) + 56px) !important;
            right: env(safe-area-inset-right, 0px) !important;
            bottom: env(safe-area-inset-bottom, 0px) !important;
            left: env(safe-area-inset-left, 0px) !important;
            display: block !important;
            overflow-y: auto !important;
            overscroll-behavior: contain;
            -webkit-overflow-scrolling: touch;
            padding: 10px clamp(20px, 4vw, 48px) !important;
            box-sizing: border-box !important;
          }
          .settings-layout {
            display: grid !important;
            width: 100% !important;
            max-width: none !important;
            grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
            align-items: start;
            column-gap: clamp(20px, 4vw, 48px);
            row-gap: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .settings-profile-column,
          .settings-actions-column {
            width: min(100%, 380px);
            min-width: 0;
            justify-self: center;
          }
        }
      `}</style>
      {/* Header */}
      <div
        className="settings-header relative z-50 flex flex-shrink-0 items-center gap-2 bg-white px-4 dark:bg-[#121212]"
        style={settingsHeaderStyle}
      >
        <button
          type="button"
          onClick={() => navigate('/member')}
          className="settings-back-button text-[#374151] dark:text-[#c7c7cc]"
          style={settingsBackButtonStyle}
          aria-label="Back to member page"
        >
          <CaretLeft size={24} weight="bold" />
        </button>
      </div>

      {/* Content */}
      <div className="settings-content min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="settings-layout mx-auto space-y-4 px-4 pt-1 pb-6" style={{ maxWidth: 'var(--app-screen-width)' }}>

          <div className="settings-profile-column flex flex-col gap-4">
          {/* Profile card */}
          <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 dark:border-[#2c2c2e] dark:bg-[#1c1c1e]">
            <div className="flex items-center gap-4">

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              aria-label="프로필 사진 변경"
              style={{
                width: '72px',
                height: '72px',
                position: 'relative',
                padding: 0,
                border: 'none',
                background: 'transparent',
                cursor: uploading ? 'not-allowed' : 'pointer',
                opacity: uploading ? 0.7 : 1,
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  width: '72px',
                  height: '72px',
                  borderRadius: '50%',
                  background: hasProfileImage ? 'transparent' : pastelBg,
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {hasProfileImage ? (
                  <img
                    src={member.profile_image_url}
                    alt="Profile"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                ) : (
                  <UserCircle size="72%" weight="fill" className="text-[rgba(44,42,39,0.55)] dark:text-white/70" />
                )}
              </div>
              <span
                style={{
                  position: 'absolute',
                  right: '-1px',
                  bottom: '1px',
                  width: '26px',
                  height: '26px',
                  borderRadius: '50%',
                  backgroundColor: '#fff',
                  border: '1px solid #111827',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 8px rgba(17,24,39,0.14)',
                }}
              >
                <Camera size={16} weight="fill" color="#111827" />
              </span>
            </button>

            <div className="min-w-0 flex-1">
              <p className="break-words text-[17px] font-semibold leading-snug text-gray-900 dark:text-white">
                {displayName}
              </p>
              <div className="mt-0.5 flex items-center">
                {usernameEditing ? (
                  <>
                    <input
                      type="text"
                      value={usernameDraft}
                      onChange={(event) => setUsernameDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') handleUsernameSave()
                        if (event.key === 'Escape') handleUsernameEditCancel()
                      }}
                      disabled={usernameSaving}
                      autoFocus
                      className="h-8 w-full min-w-0 max-w-40 rounded-none border-0 border-b border-dotted border-gray-400 bg-transparent px-0 dark:!bg-transparent text-xs font-medium text-gray-700 outline-none focus:border-gray-800 dark:border-gray-500 dark:text-gray-200 dark:focus:border-white"
                      placeholder="Username"
                    />
                    <button
                      type="button"
                      onClick={handleUsernameSave}
                      disabled={usernameSaving}
                      className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-gray-700 disabled:opacity-50 dark:text-gray-200"
                      aria-label="사용자 이름 저장"
                    >
                      <Check size={17} weight="bold" />
                    </button>
                    <button
                      type="button"
                      onClick={handleUsernameEditCancel}
                      disabled={usernameSaving}
                      className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-gray-500 disabled:opacity-50 dark:text-gray-400"
                      aria-label="사용자 이름 편집 취소"
                    >
                      <X size={16} weight="bold" />
                    </button>
                  </>
                ) : (
                  <div className="inline-flex min-w-0 items-center">
                    <span className={`truncate text-[13px] font-medium text-gray-500 dark:text-gray-400 ${username ? '' : 'italic'}`}>
                      {usernameDisplay}
                    </span>
                    {isAdminUser && <AdminBadge size={14} />}
                    <button
                      type="button"
                      onClick={handleUsernameEditStart}
                      className="-my-1 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-gray-500 dark:text-gray-400"
                      aria-label="사용자 이름 편집"
                    >
                      <PencilSimpleLine size={15} weight="regular" />
                    </button>
                  </div>
                )}
              </div>
              {usernameError && <p className="mt-1 text-xs text-red-500">{usernameError}</p>}
              <p className="mt-0.5 break-all text-xs text-gray-500 dark:text-gray-400">{member?.email}</p>
              {hasProfileImage && (
                <button
                  type="button"
                  onClick={handleDeleteProfileImage}
                  disabled={uploading}
                  className="-mb-2 py-2 text-xs font-medium text-gray-500 underline underline-offset-2 disabled:opacity-60 dark:text-gray-400"
                >
                  프로필 사진 지우기
                </button>
              )}
            </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />

            {error && <p className="text-xs text-red-500 mt-3">{error}</p>}
          </div>

          <div className={GROUP_CLASS}>
            <div className="flex min-h-[52px] items-center gap-3 px-4 py-2">
              <Palette size={21} className="flex-shrink-0 text-gray-500 dark:text-gray-400" aria-hidden="true" />
              <p className="flex-1 whitespace-nowrap text-[15px] font-medium text-gray-900 dark:text-white">화면 모드</p>
              <div className="w-[150px] min-w-0">
                <ThemeToggle />
              </div>
            </div>
          </div>
          </div>

          <div className="settings-actions-column flex flex-col gap-4">
            <div>
              <div className={GROUP_CLASS}>
                <SettingsRow icon={Lock} label="비밀번호 바꾸기" opens onClick={() => navigate('/settings/password')} />
                <SettingsRow
                  icon={DownloadSimple}
                  label={exportingData ? '준비 중…' : '내 정보 다운로드'}
                  busy={exportingData}
                  onClick={handleExportData}
                />
              </div>
              {exportDataError && (
                <p role="alert" className="mt-2 px-4 text-xs text-red-500">{exportDataError}</p>
              )}
            </div>

            <div className={GROUP_CLASS}>
              <SettingsRow
                icon={Question}
                label="앱 사용법 다시 보기"
                opens
                onClick={() => {
                  // Keep a one-time fallback signal in case navigation state is lost
                  // when the member page remounts in an installed PWA.
                  window.sessionStorage.setItem('uvain_reopen_welcome_slides', '1')
                  navigate('/member', { state: { reopenWelcomeSlides: true } })
                }}
              />
              <SettingsRow icon={Bug} label="버그 신고" opens onClick={() => setBugReportOpen(true)} />
              <SettingsRow icon={FileText} label="약관 및 정책" opens onClick={() => navigate('/legal?lang=ko')} />
            </div>

            <div className={GROUP_CLASS}>
              <SettingsRow icon={SignOut} label="로그아웃" onClick={handleLogout} />
            </div>

            <button
              type="button"
              onClick={() => {
                setDeleteAccountError('')
                setDeleteAccountPassword('')
                setDeleteCaptchaToken('')
                setDeleteAccountOpen(true)
              }}
              className="mx-auto min-h-11 px-5 text-[13px] font-medium text-red-600 dark:text-red-400"
            >
              회원탈퇴
            </button>
          </div>
        </div>
      </div>

      <BugReportDialog open={bugReportOpen} onClose={() => setBugReportOpen(false)} />

      {deleteAccountOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
          <section
            ref={deleteDialogRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            tabIndex={-1}
            onKeyDown={handleDeleteDialogKeyDown}
            className="max-h-[85dvh] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-5 shadow-xl dark:bg-[#161616]"
          >
            <h2 id="delete-account-title" className="text-base font-bold text-gray-900 dark:text-white">
              계정을 영구 삭제할까요?
            </h2>
            <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-300">
              회원 탈퇴 시 계정에 연결된 프로필·댓글·노트 등 개인정보는 삭제 또는 익명화 처리됩니다. 다만 제휴 매장에 제공된 최소한의 방문·리워드 기록은 리워드 확인과 문의·분쟁 처리를 위해 거래일로부터 최대 12개월 보관한 뒤 삭제 또는 익명화합니다. 탈퇴는 되돌릴 수 없습니다.
            </p>
            <button
              type="button"
              onClick={() => setPrivacyPolicyOpen(true)}
              className="mt-2 text-sm font-medium text-blue-600 underline underline-offset-2 dark:text-blue-400"
            >
              개인정보처리방침 보기
            </button>
            <form onSubmit={handleDeleteAccount}>
              <label className="mt-4 block text-xs font-medium text-gray-700 dark:text-gray-300">
                확인을 위해 비밀번호를 입력하세요.
                <input
                  type="password"
                  name="current-password"
                  value={deleteAccountPassword}
                  onChange={(event) => setDeleteAccountPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                  disabled={deleteAccountLoading}
                  className="mt-2 w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm text-gray-900 outline-none focus:border-red-500 dark:border-gray-700 dark:text-white"
                />
              </label>
              <CaptchaChallenge onVerify={setDeleteCaptchaToken} resetKey={deleteCaptchaResetKey} reserveSpace={false} />
              {deleteAccountError && <p role="alert" className="mt-3 text-sm text-red-600">{deleteAccountError}</p>}
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={closeDeleteAccountDialog}
                  disabled={deleteAccountLoading}
                  className="flex-1 rounded-full border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:text-gray-200"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={deleteAccountLoading || !deleteAccountPassword || (isCaptchaEnabled && !deleteCaptchaToken)}
                  className="flex-1 rounded-full bg-red-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {deleteAccountLoading ? '삭제 중...' : '계정 영구 삭제'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {privacyPolicyOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4">
          <section
            ref={privacyDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-privacy-policy-title"
            tabIndex={-1}
            onKeyDown={handlePrivacyDialogKeyDown}
            className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl bg-white p-5 shadow-xl dark:bg-[#161616]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="delete-privacy-policy-title" className="text-base font-bold text-gray-900 dark:text-white">
                  개인정보처리방침
                </h2>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  시행일: {legalDocuments.privacy.ko.effectiveDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrivacyPolicyOpen(false)}
                className="rounded-full px-3 py-1.5 text-sm font-semibold text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
              >
                닫기
              </button>
            </div>
            <div className="legal-document-content mt-4 overflow-y-auto rounded-xl bg-gray-50 p-4 text-sm leading-6 text-gray-700 dark:bg-[#202020] dark:text-gray-200" tabIndex={0} aria-label="개인정보 처리방침 본문">
              <p className="whitespace-pre-wrap">{legalDocuments.privacy.ko.body}</p>
            </div>
          </section>
        </div>
      )}

      {/* Crop modal */}
      {cropModalOpen && cropImageSrc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
          <div
            ref={cropDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-crop-title"
            tabIndex={-1}
            onKeyDown={handleCropDialogKeyDown}
            className="bg-white rounded-2xl p-4 w-full max-w-sm flex flex-col gap-4 dark:bg-[#111111]"
          >
            <h2 id="settings-crop-title" className="text-sm font-semibold text-gray-900 mb-1 dark:text-white">프로필 사진 자르기</h2>
            <div className="relative w-full h-64 rounded-xl overflow-hidden bg-gray-900">
              <Cropper
                image={cropImageSrc}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="round"
                showGrid={false}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={(_, areaPixels) => setCroppedAreaPixels(areaPixels)}
              />
            </div>
            <div className="flex items-center gap-2 pt-1">
              <input
                type="range" min={1} max={3} step={0.1} value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="flex-1"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => { setCropModalOpen(false); setCropImageSrc(null); setCroppedAreaPixels(null) }}
                className="px-3 py-1.5 rounded-full text-xs text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleCropConfirm}
                disabled={uploading}
                className="px-4 py-1.5 rounded-full bg-gray-900 text-white text-xs font-medium disabled:opacity-60 dark:bg-gray-100 dark:text-gray-950"
              >
                {uploading ? '저장 중...' : '저장'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const settingsBackButtonStyle = {
  position: 'absolute',
  left: '14px',
  top: 'calc(env(safe-area-inset-top, 0px) + 6px)',
  zIndex: 1,
  background: 'none',
  border: 'none',
  fontSize: '24px',
  cursor: 'pointer',
  padding: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  transition: 'color 0.2s',
  width: '44px',
  height: '44px',
}

const settingsHeaderStyle = {
  height: 'calc(env(safe-area-inset-top, 0px) + 56px)',
  minHeight: 'calc(env(safe-area-inset-top, 0px) + 56px)',
  boxSizing: 'border-box',
}
