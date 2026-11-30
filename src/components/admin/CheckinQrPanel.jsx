import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useFeedback } from '../feedback/feedbackContext'
import { buildCheckinQrUrl } from '../../domain/checkinQr'

function formatDate(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('sv-SE', { timeZone: 'Europe/Amsterdam' })
}

function statusOf(row) {
  if (!row.token) return { label: '미발급', className: 'bg-gray-100 text-gray-600' }
  if (row.first_used_at) {
    return { label: `새 QR 사용 중 · ${formatDate(row.first_used_at)}부터`, className: 'bg-green-50 text-green-700' }
  }
  return { label: '발급됨 · 아직 사용 전', className: 'bg-amber-50 text-amber-700' }
}

/**
 * Admin 'Check-IN 점검' tab: each partner store's check-in QR address.
 * The admin copies the address into a QR maker (static QR), prints it and
 * replaces the store's old QR. The old ID-only QR keeps working until the
 * first real Check-IN with the new QR; reissuing stops the current QR at once.
 */
export default function CheckinQrPanel() {
  const { toast, confirm } = useFeedback()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState(null)
  const [showArchived, setShowArchived] = useState(false)

  const load = useCallback(async () => {
    setError('')
    const { data, error: loadError } = await supabase.rpc('admin_list_checkin_qr')
    if (loadError || !Array.isArray(data)) {
      setError('매장 QR 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.')
    } else {
      setRows(data)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    // Initial load; load() sets state only after the request returns.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [load])

  const issue = async (row) => {
    if (row.token) {
      const ok = await confirm({
        icon: 'warning',
        title: `${row.partnership_name || '이 매장'} QR을 재발급할까요?`,
        message: '지금 매장에 붙어 있는 새 QR은 바로 사용할 수 없게 돼요. 새 주소로 QR을 다시 만들어 붙여야 해요.',
        confirmLabel: '재발급',
        cancelLabel: '취소',
        tone: 'danger',
      })
      if (!ok) return
    }

    setSavingId(row.partnership_id)
    setError('')
    const { error: issueError } = await supabase.rpc('admin_issue_checkin_qr', {
      p_partnership_id: row.partnership_id,
    })
    if (issueError) {
      setError('QR 주소를 발급하지 못했습니다. 다시 시도해 주세요.')
    } else {
      toast.success(row.token ? 'QR 주소를 재발급했어요' : 'QR 주소를 발급했어요')
      await load()
    }
    setSavingId(null)
  }

  const copy = async (url) => {
    try {
      await navigator.clipboard.writeText(url)
      toast.success('QR 주소를 복사했어요')
    } catch {
      toast.error('복사하지 못했어요', { message: '주소를 길게 눌러 직접 복사해 주세요.' })
    }
  }

  if (loading) return null

  const archivedCount = rows.filter((row) => row.is_archived).length
  const visibleRows = rows.filter((row) => showArchived || !row.is_archived)

  return (
    <section className="mb-6 space-y-3" aria-labelledby="checkin-qr-title">
      <div className="flex items-center justify-between">
        <h2 id="checkin-qr-title" className="font-semibold text-gray-900">매장 Check-IN QR</h2>
        <button onClick={load} className="text-sm text-blue-600">새로고침</button>
      </div>
      <p className="break-keep text-xs leading-snug text-gray-500">
        매장마다 QR 주소를 발급해 복사한 뒤, QR Monkey 같은 곳에서 <strong>정적(Static) QR</strong>로 만들어 주세요.
        가운데 로고를 넣으면 오류 정정 수준을 High로 설정하고, 인쇄 전에 앱으로 한 번 스캔해 확인해 주세요.
        새 QR로 첫 Check-IN이 기록되면 그 매장의 예전 QR은 더 이상 작동하지 않아요.
        QR 사진을 SNS나 홍보물에 올리지 않도록 매장에도 안내해 주세요.
      </p>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <ul className="space-y-2">
        {visibleRows.map((row) => {
          const status = statusOf(row)
          const url = row.token ? buildCheckinQrUrl(window.location.origin, row.token) : ''
          const saving = savingId === row.partnership_id
          return (
            <li key={row.partnership_id} className="rounded-xl border border-gray-200 bg-white p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="min-w-0 break-keep text-sm font-semibold text-gray-900">
                  {row.partnership_name || row.partnership_id}
                  {row.is_archived && <span className="ml-1.5 text-xs font-normal text-gray-400">(제휴 종료)</span>}
                </p>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${status.className}`}>{status.label}</span>
              </div>
              {url && (
                <p className="mt-2 select-all break-all rounded-lg bg-gray-50 px-2 py-1.5 font-mono text-xs text-gray-700">{url}</p>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                {url && (
                  <button
                    type="button"
                    onClick={() => copy(url)}
                    className="rounded-full bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white active:bg-orange-600"
                  >
                    주소 복사
                  </button>
                )}
                {!row.is_archived && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => issue(row)}
                    className="rounded-full bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-900 active:bg-gray-200 disabled:opacity-50"
                  >
                    {saving ? '처리 중…' : row.token ? '재발급' : 'QR 주소 발급'}
                  </button>
                )}
                {row.token && (
                  <span className="self-center text-xs text-gray-400">발급 {formatDate(row.issued_at)}</span>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      {archivedCount > 0 && (
        <button onClick={() => setShowArchived((value) => !value)} className="text-xs text-gray-500 underline">
          {showArchived ? '제휴 종료 매장 숨기기' : `제휴 종료 매장 ${archivedCount}곳 보기`}
        </button>
      )}
    </section>
  )
}
