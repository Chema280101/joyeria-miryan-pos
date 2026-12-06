import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  count?: number
  icon?: ReactNode
}

interface SegmentedControlProps<T extends string> {
  value: T
  options: readonly SegmentedOption<T>[]
  onChange: (value: T) => void
  variant?: 'solid' | 'accent'
  size?: 'sm' | 'md'
  ariaLabel?: string
  scrollable?: boolean
  className?: string
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  variant = 'solid',
  size = 'sm',
  ariaLabel,
  scrollable = false,
  className,
}: SegmentedControlProps<T>) {
  const heightCls = size === 'sm' ? 'min-h-[36px] py-1 px-2.5 text-xs' : 'min-h-[40px] py-1.5 px-3 text-xs'

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center p-0.5 border gap-0.5',
        scrollable ? 'overflow-x-auto max-w-full flex-nowrap' : 'flex-wrap',
        className
      )}
      style={{
        backgroundColor: 'var(--bg-subtle)',
        borderColor: 'var(--border-subtle)',
        borderRadius: 'var(--radius-control)',
      }}
    >
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer touch-manipulation transition-all',
              heightCls,
              active ? 'font-bold shadow-xs' : 'font-medium hover:bg-black/[0.04]'
            )}
            style={{
              borderRadius: 'calc(var(--radius-control) - 2px)',
              backgroundColor: active
                ? variant === 'accent'
                  ? 'var(--brand-accent)'
                  : 'var(--brand-primary)'
                : 'transparent',
              color: active ? '#ffffff' : 'var(--text-secondary)',
            }}
          >
            {opt.icon}
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span
                className="font-mono-num text-[10.5px] px-1.5 py-0.5 leading-none"
                style={{
                  borderRadius: 'var(--radius-tag)',
                  backgroundColor: active ? 'rgba(255,255,255,0.2)' : 'var(--bg-muted)',
                  color: active ? '#ffffff' : 'var(--text-muted)',
                }}
              >
                {opt.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
