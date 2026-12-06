import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { CircleNotch } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'

export type ButtonVariant =
  | 'accent'
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'danger-outline'

export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon'

interface ButtonStyleOptions {
  variant?: ButtonVariant
  size?: ButtonSize
  fullWidth?: boolean
  className?: string
}

const BASE_CLASSES =
  'btn-base inline-flex items-center justify-center font-semibold select-none whitespace-nowrap cursor-pointer touch-manipulation transition-all duration-150 disabled:opacity-50 disabled:pointer-events-none'

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  accent: 'btn-accent text-white',
  primary: 'btn-primary text-white',
  secondary: 'btn-secondary',
  ghost: 'btn-ghost',
  danger: 'btn-danger text-white',
  'danger-outline': 'btn-danger-outline',
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs gap-1.5',
  md: 'min-h-[44px] sm:min-h-[42px] px-4 py-2 text-[13px] gap-2',
  lg: 'min-h-[46px] sm:min-h-[44px] px-5 py-2.5 text-sm gap-2',
  icon: 'w-11 h-11 sm:w-9 sm:h-9 p-0 shrink-0',
}

export function buttonStyles({
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  className,
}: ButtonStyleOptions = {}) {
  return cn(
    BASE_CLASSES,
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    fullWidth && 'w-full',
    className
  )
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  fullWidth?: boolean
  loading?: boolean
  leftIcon?: ReactNode
  rightIcon?: ReactNode
}

export function Button({
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  loading = false,
  leftIcon,
  rightIcon,
  disabled,
  children,
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={buttonStyles({ variant, size, fullWidth, className })}
      {...props}
    >
      {loading ? <CircleNotch className="w-4 h-4 animate-spin shrink-0" /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </button>
  )
}
