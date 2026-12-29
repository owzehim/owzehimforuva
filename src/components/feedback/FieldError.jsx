import { XCircle } from '@phosphor-icons/react'
import { t } from '../../lib/language'

/** Error line under a form field (#3), out of the layout flow so it moves nothing: the
    parent is `relative` with about 20px free below. Pair with INVALID_FIELD_CLASS and useFieldError. */
export function FieldError({ id, children }) {
  if (!children) return null
  return (
    <p id={id} role="alert" className="form-error-text absolute inset-x-0 top-full mt-0.5">{t(children)}</p>
  )
}

/** For content that could not load, in its place (#4). A failed action is a toast (useErrorToast). */
export function InlineAlert({ title, children }) {
  if (!title && !children) return null
  return (
    <div role="alert" className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-left dark:border-red-500/30 dark:bg-red-500/10">
      <XCircle size={22} weight="fill" className="flex-shrink-0 text-red-500" aria-hidden="true" />
      <div className="min-w-0">
        {title && <p className="break-keep text-sm font-semibold text-red-800 dark:text-red-300">{t(title)}</p>}
        {children && <p className="mt-0.5 break-keep text-xs leading-snug text-red-700 dark:text-red-300/80">{t(children)}</p>}
      </div>
    </div>
  )
}
