import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number, currency = 'PEN'): string {
  const symbol = currency === 'USD' ? '$ ' : 'S/ '
  return `${symbol}${amount.toFixed(2)}`
}

export type PaymentChannelKey = 'YAPE' | 'PLIN' | 'CASH' | 'CARD' | 'TRANSFER'

export const PAYMENT_CHANNELS: Record<
  PaymentChannelKey,
  { label: string; shortLabel: string; color: string; bgSoft: string }
> = {
  YAPE: {
    label: 'Yape',
    shortLabel: 'Yape',
    color: 'var(--pay-yape)',
    bgSoft: 'var(--pay-yape-soft)',
  },
  PLIN: {
    label: 'Plin',
    shortLabel: 'Plin',
    color: 'var(--pay-plin)',
    bgSoft: 'var(--pay-plin-soft)',
  },
  CASH: {
    label: 'Efectivo',
    shortLabel: 'Efectivo',
    color: 'var(--pay-cash)',
    bgSoft: 'var(--pay-cash-soft)',
  },
  CARD: {
    label: 'Tarjeta',
    shortLabel: 'Tarjeta',
    color: 'var(--pay-card)',
    bgSoft: 'var(--pay-card-soft)',
  },
  TRANSFER: {
    label: 'Transferencia bancaria',
    shortLabel: 'Transf.',
    color: 'var(--pay-transfer)',
    bgSoft: 'var(--pay-transfer-soft)',
  },
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
