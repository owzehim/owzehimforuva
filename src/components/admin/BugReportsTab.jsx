import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { bugReportAreaLabel } from '../../domain/bugReport'
import LoadingIndicator from '../LoadingIndicator'
import { InlineAlert } from '../feedback/FieldError.jsx'
import { useErrorToast } from '../../hooks/useErrorToast'
import { ARCHIVE_ERROR, useArchiveReport } from './useArchiveReport.js'

function formatDateTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('sv-SE', { timeZone: 'Europe/Amsterdam', dateStyle: 'short', timeStyle: 'short' })
}

/** Admin '버그 신고' tab: reports members sent from Settings. */
export default function BugReportsTab() {
  const archiveReport = useArchiveReport()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  // A list that did not load says so in its place; a failed action is a toast.
  const [loadError, setLoadError] = useState('')
  const setError = useErrorToast()

  // With a list already on screen the box would push it down, so it is a toast.
  const loadErrorToast = rows.length > 0 ? loadError : ''
  useEffect(() => { setError(loadErrorToast) }, [loadErrorToast, setError])
  const [view, setView] = useState('open')
  const [savingId, setSavingId] = useState(null)

  const load = useCallback(async () => {
    setLoadError('')
    const { data, error: loadError } = await supabase.rpc('admin_list_bug_reports')
    if (loadError || !Array.isArray(data)) {
      setLoadError('신고 목록을 불러오지 못했습니다.')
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

  const setReviewed = async (row, reviewed) => {
    setSavingId(row.id)
    setError('')
    const { error: saveError } = await supabase.rpc('admin_set_bug_report_reviewed', {
      p_report_id: row.id,
      p_reviewed: reviewed,
    })
    if (saveError) {
      setError('저장하지 못했습니다. 다시 시도해 주세요.')
    } else {
      await load()
    }
    setSavingId(null)
  }

  const removeFromList = async (row) => {
    const result = await archiveReport('bug', row.id, () => {
      setSavingId(row.id)
      setError('')
    })
    if (result === 'cancelled') return
    if (result === 'failed') setError(ARCHIVE_ERROR)
    if (result === 'archived') await load()
    setSavingId(null)
  }

  if (loading) return <div className="flex min-h-[40vh] items-center justify-center"><LoadingIndicator /></div>

  const openRows = rows.filter((row) => !row.reviewed_at)
  const doneRows = rows.filter((row) => row.reviewed_at)
  const visibleRows = view === 'open' ? openRows : doneRows

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-gray-900">버그 신고</h2>
        <button type="button" onClick={load} className="text-sm text-blue-600 dark:text-blue-400">새로고침</button>
      </div>
      <div className="flex gap-2" role="tablist" aria-label="버그 신고">
        {[
          { key: 'open', label: '검토 필요', count: openRows.length },
          { key: 'done', label: '검토 완료', count: doneRows.length },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={view === tab.key}
            onClick={() => setView(tab.key)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${view === tab.key ? 'bg-blue-600 text-white' : 'border border-gray-200 bg-white text-gray-600'}`}
          >
            {tab.label} {tab.count}
          </button>
        ))}
      </div>
      {visibleRows.length === 0 ? (
        loadError && rows.length === 0 ? <InlineAlert title={loadError} /> : (
          <p className="rounded-xl bg-white p-5 text-sm text-gray-500">
            {view === 'open' ? '검토가 필요한 신고가 없습니다.' : '완료된 신고가 없습니다.'}
          </p>
        )
      ) : (
        <ul className="space-y-2">
          {visibleRows.map((row) => (
            <li key={row.id} className="rounded-xl border border-gray-100 bg-white p-3 text-xs">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="rounded-full bg-gray-100 px-2 py-0.5 font-medium text-gray-700">{bugReportAreaLabel(row.area)}</span>
                <span className="text-sm font-semibold text-gray-900">{row.member_name}</span>
                {row.student_number && <span className="text-gray-500">{row.student_number}</span>}
                <span className="ml-auto text-gray-500">{formatDateTime(row.created_at)}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-gray-800 [overflow-wrap:anywhere]">{row.description}</p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="min-w-0 text-gray-500 [overflow-wrap:anywhere]">
                  {[row.device, row.app_version].filter(Boolean).join(' · ')}
                </span>
                <div className="flex flex-shrink-0 gap-2">
                {row.reviewed_at && (
                  <button
                    type="button"
                    disabled={savingId === row.id}
                    onClick={() => removeFromList(row)}
                    className="flex-shrink-0 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 disabled:opacity-50"
                  >
                    목록에서 제거
                  </button>
                )}
                <button
                  type="button"
                  disabled={savingId === row.id}
                  onClick={() => setReviewed(row, !row.reviewed_at)}
                  className={`flex-shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium disabled:opacity-50 ${row.reviewed_at
                    ? 'border border-gray-200 bg-white text-gray-600'
                    : 'bg-blue-600 text-white'}`}
                >
                  {savingId === row.id ? '저장 중…' : row.reviewed_at ? '다시 검토' : '검토 완료'}
                </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
