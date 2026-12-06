import { useEffect, useRef, type ReactNode } from 'react'
import { X } from '@phosphor-icons/react'
import { useBoutiqueStore } from '@/store/useBoutiqueStore'
import { cn } from '@/lib/utils'

interface ModalProps {
  open: boolean
  onClose: () => void
  labelledBy?: string
  ariaLabel?: string
  variant?: 'panel' | 'receipt'
  maxWidthClass?: string
  noPadding?: boolean
  className?: string
  children: ReactNode
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Accessible dialog wrapper with role="dialog", aria-modal="true",
 * focus trap, focus restoration, Escape dismissal, backdrop click, and scroll lock.
 */
export function Modal({
  open,
  onClose,
  labelledBy,
  ariaLabel,
  variant = 'panel',
  maxWidthClass = 'max-w-lg',
  noPadding = false,
  className,
  children,
}: ModalProps) {
  const modalStyle = useBoutiqueStore((s) => s.settings.componentStyles?.modalStyle ?? 'backdrop-blur')
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return

    previousFocusRef.current = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    // Focus first focusable element inside the dialog if focus is outside
    const frameId = window.requestAnimationFrame(() => {
      const dialog = dialogRef.current
      if (!dialog) return
      if (!dialog.contains(document.activeElement)) {
        const first = dialog.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)
        if (first) {
          first.focus({ preventScroll: true })
        } else {
          dialog.focus({ preventScroll: true })
        }
      }
    })

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current()
        return
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null)
        if (focusables.length === 0) {
          e.preventDefault()
          return
        }
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey) {
          if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
            e.preventDefault()
            last.focus()
          }
        } else if (document.activeElement === last || !dialogRef.current.contains(document.activeElement)) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.cancelAnimationFrame(frameId)
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
      previousFocusRef.current?.focus?.({ preventScroll: true })
    }
  }, [open])

  if (!open) return null

  const backdropClass =
    modalStyle === 'dimmed'
      ? 'bg-black/60'
      : modalStyle === 'glass-sheet'
        ? 'bg-black/40 backdrop-blur-[6px]'
        : 'bg-black/50 backdrop-blur-[3px]'

  return (
    <div
      className={cn(
        'modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4',
        backdropClass
      )}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-label={!labelledBy ? ariaLabel : undefined}
        tabIndex={-1}
        className={cn(
          'modal-dialog w-full max-h-[92dvh] focus:outline-none',
          maxWidthClass,
          variant === 'panel' &&
            cn(
              'panel border-[var(--border-strong)] shadow-[var(--shadow-elevated)]',
              noPadding ? 'p-0 overflow-hidden flex flex-col' : 'p-5 sm:p-6 overflow-y-auto',
              modalStyle === 'glass-sheet' && 'bg-white/95 backdrop-blur-md'
            ),
          variant === 'receipt' && 'overflow-y-auto',
          className
        )}
      >
        {variant === 'receipt' ? (
          <>
            <div className="receipt-sheet p-5 sm:p-6 space-y-4">{children}</div>
            <div className="receipt-tear" aria-hidden="true" />
          </>
        ) : (
          children
        )}
      </div>
    </div>
  )
}

interface ModalHeaderProps {
  id?: string
  title: ReactNode
  subtitle?: ReactNode
  onClose?: () => void
  closeLabel?: string
  leftSlot?: ReactNode
  rightSlot?: ReactNode
  className?: string
}

export function ModalHeader({
  id,
  title,
  subtitle,
  onClose,
  closeLabel = 'Cerrar ventana',
  leftSlot,
  rightSlot,
  className,
}: ModalHeaderProps) {
  return (
    <div
      className={cn(
        'px-5 sm:px-6 py-4 border-b flex items-start justify-between gap-3 shrink-0',
        className
      )}
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundColor: 'var(--bg-surface)',
      }}
    >
      <div className="flex items-start gap-3 min-w-0">
        {leftSlot}
        <div className="min-w-0">
          <h2
            id={id}
            className="font-heading text-lg font-bold leading-snug truncate"
            style={{ color: 'var(--text-primary)' }}
          >
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs mt-0.5 leading-snug" style={{ color: 'var(--text-muted)' }}>
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {rightSlot}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="w-11 h-11 sm:w-9 sm:h-9 -mr-1 -mt-0.5 flex items-center justify-center hover:bg-black/[0.06] active:bg-black/[0.09] transition-colors cursor-pointer shrink-0 touch-manipulation"
            style={{
              borderRadius: 'var(--radius-control)',
              color: 'var(--text-muted)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  )
}

export function ModalBody({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('px-5 sm:px-6 py-4 sm:py-5 overflow-y-auto flex-1 space-y-4', className)}>
      {children}
    </div>
  )
}

export function ModalFooter({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'px-5 sm:px-6 py-3.5 border-t flex flex-wrap items-center justify-end gap-2.5 shrink-0',
        className
      )}
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundColor: 'var(--bg-subtle)',
      }}
    >
      {children}
    </div>
  )
}
