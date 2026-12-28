import { supabase } from '../../lib/supabase'
import { useFeedback } from '../feedback/feedbackContext.js'

export const ARCHIVE_ERROR = '목록에서 제거하지 못했습니다.'

/**
 * '목록에서 제거' for a completed report. Hides it from the admin list; the
 * record stays in the database until its retention ends.
 * onStart runs once the administrator has confirmed.
 * Resolves to 'cancelled', 'archived' or 'failed'.
 */
export function useArchiveReport() {
  const { confirm } = useFeedback()
  return async (kind, reportId, onStart) => {
    if (!(await confirm({
      title: '목록에서 제거할까요?',
      message: '기록은 보관 기간이 끝날 때까지 저장됩니다.',
      confirmLabel: '제거',
      cancelLabel: '취소',
    }))) return 'cancelled'
    onStart()
    const { error } = await supabase.rpc('admin_archive_report', { p_kind: kind, p_report_id: reportId })
    return error ? 'failed' : 'archived'
  }
}
