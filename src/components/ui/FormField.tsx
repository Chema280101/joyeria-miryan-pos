import {
  forwardRef,
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { WarningCircle, Eye, EyeSlash, MagnifyingGlass, X } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'

interface FormFieldProps {
  id?: string
  label: string
  required?: boolean
  optional?: boolean
  hint?: string
  error?: string
  rightLabel?: ReactNode
  className?: string
  children: (a11yProps: {
    id: string
    'aria-invalid'?: boolean
    'aria-describedby'?: string
  }) => ReactNode
}

/**
 * Accessible form field wrapper with visible label, optional/required indicators,
 * helper text, and inline error feedback linked via aria-describedby.
 */
export function FormField({
  id,
  label,
  required,
  optional,
  hint,
  error,
  rightLabel,
  className,
  children,
}: FormFieldProps) {
  const autoId = useId()
  const fieldId = id ?? autoId
  const errorId = `${fieldId}-error`
  const hintId = `${fieldId}-hint`

  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined

  return (
    <div className={cn('flex flex-col gap-1.5 min-w-0', className)}>
      <div className="flex items-baseline justify-between gap-2 min-w-0">
        <label
          htmlFor={fieldId}
          className="block text-xs font-semibold leading-snug min-w-0 break-words"
          style={{ color: 'var(--text-secondary)' }}
        >
          {label}
          {required && (
            <span className="ml-0.5 text-red-600" aria-hidden="true">
              *
            </span>
          )}
          {optional && !required && (
            <span className="ml-1.5 font-normal text-[11px] whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
              (opcional)
            </span>
          )}
        </label>
        {rightLabel && (
          <span className="text-[11px] leading-snug shrink-0" style={{ color: 'var(--text-muted)' }}>
            {rightLabel}
          </span>
        )}
      </div>

      {children({
        id: fieldId,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
      })}

      {error && (
        <p id={errorId} role="alert" className="flex items-center gap-1.5 text-[11px] font-medium text-red-700 leading-snug">
          <WarningCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
      {!error && hint && (
        <p id={hintId} className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
          {hint}
        </p>
      )}
    </div>
  )
}

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  leftAddon?: ReactNode
  rightAddon?: ReactNode
  compact?: boolean
  wrapperClassName?: string
}

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(
  ({ className, wrapperClassName, leftAddon, rightAddon, compact = false, type = 'text', ...props }, ref) => {
    const [showPassword, setShowPassword] = useState(false)
    const isPassword = type === 'password'
    const effectiveType = isPassword && showPassword ? 'text' : type
    const heightClass = compact
      ? 'min-h-[40px] sm:min-h-[36px] py-1.5 text-base sm:text-xs'
      : 'min-h-[44px] sm:min-h-[42px] py-2 text-base sm:text-[13px]'

    return (
      <div className={cn('relative flex items-center w-full min-w-0', wrapperClassName)}>
        {leftAddon && (
          <span
            className="absolute left-3 flex items-center pointer-events-none text-xs font-medium select-none"
            style={{ color: 'var(--text-muted)' }}
          >
            {leftAddon}
          </span>
        )}
        <input
          ref={ref}
          type={effectiveType}
          className={cn(
            'field-input w-full min-w-0 px-3',
            heightClass,
            leftAddon && 'pl-9',
            (rightAddon || isPassword) && 'pr-10',
            className
          )}
          {...props}
        />
        {isPassword ? (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            className="absolute right-1.5 p-1.5 rounded-md hover:bg-black/5 cursor-pointer transition-colors touch-manipulation"
            style={{ color: 'var(--text-muted)' }}
          >
            {showPassword ? <EyeSlash className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        ) : (
          rightAddon && (
            <span
              className="absolute right-3 flex items-center text-xs"
              style={{ color: 'var(--text-muted)' }}
            >
              {rightAddon}
            </span>
          )
        )}
      </div>
    )
  }
)
TextInput.displayName = 'TextInput'

export interface SelectInputProps extends SelectHTMLAttributes<HTMLSelectElement> {
  compact?: boolean
}

export const SelectInput = forwardRef<HTMLSelectElement, SelectInputProps>(
  ({ className, compact = false, children, ...props }, ref) => {
    const heightClass = compact
      ? 'min-h-[40px] sm:min-h-[36px] py-1.5 text-base sm:text-xs'
      : 'min-h-[44px] sm:min-h-[42px] py-2 text-base sm:text-[13px]'
    return (
      <select ref={ref} className={cn('field-input w-full min-w-0 px-3', heightClass, className)} {...props}>
        {children}
      </select>
    )
  }
)
SelectInput.displayName = 'SelectInput'

export interface TextareaInputProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {}

export const TextareaInput = forwardRef<HTMLTextAreaElement, TextareaInputProps>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn('field-input w-full min-w-0 px-3 py-2.5 text-base sm:text-[13px] resize-y', className)}
      {...props}
    />
  )
)
TextareaInput.displayName = 'TextareaInput'

interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: string
  onChange: (value: string) => void
  onClear?: () => void
  compact?: boolean
  rightAddon?: ReactNode
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(
  ({ value, onChange, onClear, compact = false, className, rightAddon, ...props }, ref) => {
    const heightClass = compact
      ? 'min-h-[40px] sm:min-h-[36px] py-1.5 text-base sm:text-xs'
      : 'min-h-[44px] sm:min-h-[42px] py-2 text-base sm:text-[13px]'
    return (
      <div className={cn('relative flex items-center min-w-0', className)}>
        <MagnifyingGlass
          className="w-4 h-4 absolute left-3 pointer-events-none"
          style={{ color: 'var(--text-muted)' }}
          aria-hidden="true"
        />
        <input
          ref={ref}
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn('field-input w-full min-w-0 pl-9 pr-9', heightClass)}
          {...props}
        />
        {value ? (
          <button
            type="button"
            onClick={() => {
              onChange('')
              onClear?.()
            }}
            aria-label="Limpiar búsqueda"
            className="absolute right-1.5 p-1.5 rounded-md hover:bg-black/5 cursor-pointer touch-manipulation"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          rightAddon
        )}
      </div>
    )
  }
)
SearchInput.displayName = 'SearchInput'

export interface CheckboxInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {}

export const CheckboxInput = forwardRef<HTMLInputElement, CheckboxInputProps>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      type="checkbox"
      className={cn(
        'w-4 h-4 shrink-0 rounded-[var(--radius-tag)] accent-[var(--brand-accent)] cursor-pointer transition-colors',
        className
      )}
      {...props}
    />
  )
)
CheckboxInput.displayName = 'CheckboxInput'

export function FormActions({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn('pt-3.5 border-t flex flex-wrap items-center justify-end gap-2.5', className)}
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      {children}
    </div>
  )
}
