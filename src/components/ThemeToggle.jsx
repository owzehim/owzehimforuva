import { Desktop, Moon, Sun } from '@phosphor-icons/react'
import { useTheme } from '../hooks/useTheme'

const OPTIONS = [
  { value: 'light', label: 'Light', name: '라이트 모드', icon: Sun },
  { value: 'dark', label: 'Dark', name: '다크 모드', icon: Moon },
  { value: 'system', label: 'System', name: '시스템 설정과 같게', icon: Desktop },
]

export default function ThemeToggle({ disabled = false }) {
  const { theme, setTheme } = useTheme()

  return (
    <div className="grid grid-cols-3 gap-1 rounded-full border border-gray-200 bg-gray-100 p-1 dark:border-gray-700 dark:bg-gray-900">
      {OPTIONS.map(({ value, label, name, icon: Icon }) => {
        const active = theme === value
        return (
          <button
            key={value}
            type="button"
            onClick={() => setTheme(value)}
            disabled={disabled}
            className={
              'flex h-9 items-center justify-center rounded-full text-xs font-semibold transition-colors ' +
              (active
                ? 'bg-[white] text-gray-950 shadow-sm dark:bg-gray-700 dark:text-white'
                : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white')
            }
            aria-label={name}
            aria-pressed={active}
            title={label}
          >
            <Icon size={17} weight={active ? 'fill' : 'regular'} />
          </button>
        )
      })}
    </div>
  )
}
