import { ArrowsLeftRight, Money, CreditCard } from '@phosphor-icons/react'
import type { SinglePaymentMethod } from '@/store/useBoutiqueStore'
import { cn } from '@/lib/utils'

interface PaymentBrandIconProps {
  method: SinglePaymentMethod
  size?: 'xs' | 'sm' | 'md' | 'lg'
  framed?: boolean
  className?: string
}

const SIZE_MAP = {
  xs: { box: 'w-3.5 h-3.5', icon: 'w-3 h-3', frame: 'w-6 h-6' },
  sm: { box: 'w-4 h-4', icon: 'w-3.5 h-3.5', frame: 'w-7 h-7' },
  md: { box: 'w-5 h-5', icon: 'w-4 h-4', frame: 'w-8 h-8' },
  lg: { box: 'w-6 h-6', icon: 'w-5 h-5', frame: 'w-10 h-10' },
} as const

const METHOD_FRAME_BG: Record<SinglePaymentMethod, { bg: string; color: string }> = {
  YAPE: { bg: 'var(--pay-yape-soft)', color: 'var(--pay-yape)' },
  PLIN: { bg: 'var(--pay-plin-soft)', color: 'var(--pay-plin)' },
  CASH: { bg: 'var(--pay-cash-soft)', color: 'var(--pay-cash)' },
  CARD: { bg: 'var(--pay-card-soft)', color: 'var(--pay-card)' },
  TRANSFER: { bg: 'var(--pay-transfer-soft)', color: 'var(--pay-transfer)' },
}

/**
 * Renders the official brand logos for Peruvian digital wallets (Yape & Plin)
 * and clean icons for Cash, Card, and Bank Transfer.
 */
export function PaymentBrandIcon({
  method,
  size = 'md',
  framed = false,
  className,
}: PaymentBrandIconProps) {
  const dims = SIZE_MAP[size]

  const glyph =
    method === 'YAPE' ? (
      <img
        src="/logos/yape.png"
        alt=""
        aria-hidden="true"
        className={cn(dims.box, 'shrink-0 object-contain select-none', !framed && className)}
      />
    ) : method === 'PLIN' ? (
      <img
        src="/logos/plin.png"
        alt=""
        aria-hidden="true"
        className={cn(dims.box, 'shrink-0 object-contain select-none', !framed && className)}
      />
    ) : method === 'CASH' ? (
      <Money className={cn(dims.icon, 'shrink-0', !framed && className)} aria-hidden="true" />
    ) : method === 'CARD' ? (
      <CreditCard className={cn(dims.icon, 'shrink-0', !framed && className)} aria-hidden="true" />
    ) : (
      <ArrowsLeftRight className={cn(dims.icon, 'shrink-0', !framed && className)} aria-hidden="true" />
    )

  if (!framed) return glyph

  const tone = METHOD_FRAME_BG[method]
  return (
    <span
      className={cn('inline-flex items-center justify-center shrink-0 border', dims.frame, className)}
      style={{
        backgroundColor: tone.bg,
        color: tone.color,
        borderColor: 'color-mix(in srgb, currentColor 18%, transparent)',
        borderRadius: 'var(--radius-control)',
      }}
    >
      {glyph}
    </span>
  )
}
