import { useState, type ReactNode } from 'react'
import { CheckCircle, SealCheck, Printer, PaperPlaneTilt, X } from '@phosphor-icons/react'
import { Modal } from '@/components/ui/Modal'
import { Button, buttonStyles } from '@/components/ui/Button'
import { useBoutiqueStore, type Sale } from '@/store/useBoutiqueStore'
import { cn, formatCurrency, formatDateTime, PAYMENT_CHANNELS } from '@/lib/utils'
import {
  buildQrSvg,
  printSaleTicket,
  type TicketPaperSize,
} from '@/lib/thermalPrint'

interface SaleReceiptModalProps {
  sale: Sale | null
  onClose: () => void
  onUpgradeToFiscal?: (sale: Sale) => void
  primaryAction?: ReactNode
  labelledBy?: string
}

export function SaleReceiptModal({
  sale,
  onClose,
  onUpgradeToFiscal,
  primaryAction,
  labelledBy = 'sale-receipt-title',
}: SaleReceiptModalProps) {
  const { settings } = useBoutiqueStore()
  const [paperSize, setPaperSize] = useState<TicketPaperSize>('80mm')

  const buildWhatsAppLink = (s: Sale) => {
    const lines = [
      `*${settings.storeName}*`,
      s.fiscalSeriesNumber
        ? `Comprobante: ${s.fiscalSeriesNumber}`
        : `Nota de venta: ${s.saleNumber}`,
      `Fecha: ${formatDateTime(s.createdAt)}`,
      `Cliente: ${s.customerName}`,
      '--------------------------------',
      ...s.items.map(
        (i) => `${i.qty} x ${i.productName}  ${formatCurrency(i.total, settings.currency)}`
      ),
      '--------------------------------',
      ...(s.discount > 0
        ? [`Descuento: -${formatCurrency(s.discount, settings.currency)}`]
        : []),
      `*TOTAL: ${formatCurrency(s.total, settings.currency)}*`,
      '',
      'Gracias por tu preferencia.',
    ]
    const cleanPhone = s.customerPhone?.replace(/\D/g, '') || ''
    const base = cleanPhone ? `https://wa.me/51${cleanPhone}` : 'https://wa.me/'
    return `${base}?text=${encodeURIComponent(lines.join('\n'))}`
  }

  const isFiscal = sale ? sale.documentType !== 'INTERNAL' : false
  const docTitle = sale
    ? sale.documentType === 'INTERNAL'
      ? 'NOTA DE VENTA'
      : sale.documentType === 'BOLETA'
        ? 'BOLETA DE VENTA ELECTRÓNICA'
        : 'FACTURA ELECTRÓNICA'
    : ''

  const series = sale ? sale.fiscalSeriesNumber || sale.saleNumber : ''
  const taxableBase = sale && isFiscal ? sale.total / 1.18 : sale?.subtotal || 0
  const igvAmount = sale && isFiscal ? sale.total - taxableBase : 0

  const qrSvg =
    sale && isFiscal
      ? buildQrSvg(
          sale.fiscalQr ||
            `${settings.ruc}|${sale.documentType}|${series}|${igvAmount.toFixed(2)}|${sale.total.toFixed(2)}`,
          84
        )
      : ''

  return (
    <Modal
      open={Boolean(sale)}
      onClose={onClose}
      variant="panel"
      maxWidthClass="max-w-lg"
      labelledBy={labelledBy}
      noPadding
    >
      {sale && (
        <div className="flex flex-col max-h-[90vh]">
          {/* Top Bar: Title + Paper Size Selector + Close */}
          <div
            className="px-5 py-3.5 border-b flex items-center justify-between gap-3 shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <h2 id={labelledBy} className="font-heading text-sm font-bold truncate">
                Vista previa de ticket
              </h2>
              {isFiscal && sale.fiscalStatus === 'ACEPTADO' && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 shrink-0">
                  <CheckCircle className="w-3 h-3" />
                  SUNAT
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div
                className="inline-flex rounded-lg border p-0.5"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                }}
                role="group"
                aria-label="Formato de papel"
              >
                {(['80mm', '58mm', 'A4'] as const).map((size) => {
                  const active = paperSize === size
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setPaperSize(size)}
                      className={cn(
                        'px-2 py-1 rounded-md text-[11px] font-mono-num transition-colors cursor-pointer',
                        active ? 'font-bold' : 'font-medium hover:text-[var(--text-primary)]'
                      )}
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--brand-primary)',
                              color: 'var(--brand-on-primary)',
                            }
                          : { color: 'var(--text-muted)' }
                      }
                    >
                      {size}
                    </button>
                  )
                })}
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar comprobante"
                className="w-9 h-9 flex items-center justify-center rounded-[var(--radius-control)] hover:bg-black/5 transition-colors cursor-pointer touch-manipulation"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Recessed Stage with Authentic Thermal Ticket Paper */}
          <div
            className="p-4 sm:p-5 overflow-y-auto flex justify-center"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
          >
            <div
              className={cn(
                'w-full bg-white text-black border shadow-sm px-5 py-5 space-y-3 transition-all',
                paperSize === '58mm'
                  ? 'max-w-[260px] text-[11px]'
                  : paperSize === '80mm'
                    ? 'max-w-[330px] text-xs'
                    : 'max-w-full text-xs rounded-lg'
              )}
              style={{
                borderColor: 'var(--border-strong)',
                fontFamily:
                  paperSize === 'A4'
                    ? "'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif"
                    : "'JetBrains Mono', ui-monospace, monospace",
              }}
            >
              {/* Store Header */}
              <div className="text-center space-y-0.5">
                <p className="font-bold text-sm uppercase tracking-wide">
                  {settings.storeName}
                </p>
                {settings.razonSocial && (
                  <p className="text-[10px] text-neutral-600">{settings.razonSocial}</p>
                )}
                {settings.ruc && (
                  <p className="text-[11px] font-bold text-neutral-800">
                    RUC: {settings.ruc}
                  </p>
                )}
                {settings.address && (
                  <p className="text-[10px] text-neutral-600">{settings.address}</p>
                )}
                {settings.phone && (
                  <p className="text-[10px] text-neutral-600">Tel: {settings.phone}</p>
                )}
              </div>

              {/* Document Box */}
              <div className="border border-neutral-900 px-2.5 py-2 text-center">
                <p className="font-bold text-[11px] tracking-wide">{docTitle}</p>
                <p className="font-bold text-xs mt-0.5">{series}</p>
              </div>

              {/* Sale Metadata */}
              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-600">Fecha:</span>
                  <span className="text-right">{formatDateTime(sale.createdAt)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-600">Cliente:</span>
                  <span className="font-bold text-right truncate max-w-[190px]">
                    {sale.customerName}
                  </span>
                </div>
                {sale.customerDocNumber &&
                  sale.customerDocNumber !== '00000000' &&
                  sale.customerDocNumber !== '-' && (
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-600">
                        {sale.customerDocType === '6' ? 'RUC:' : 'DNI:'}
                      </span>
                      <span>{sale.customerDocNumber}</span>
                    </div>
                  )}
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-600">Pago:</span>
                  <span className="text-right">
                    {sale.paymentBreakdown
                      .map(
                        (b) =>
                          `${PAYMENT_CHANNELS[b.method].shortLabel}${
                            sale.paymentBreakdown.length > 1
                              ? ` (${formatCurrency(b.amount, settings.currency)})`
                              : ''
                          }`
                      )
                      .join(' + ')}
                  </span>
                </div>
              </div>

              {/* Items Table */}
              <div className="border-y border-dashed border-neutral-800 py-2.5 space-y-1.5">
                <div className="flex justify-between text-[10px] font-bold uppercase text-neutral-700 border-b border-dashed border-neutral-300 pb-1">
                  <span>Cant · Descripción</span>
                  <span>Importe</span>
                </div>
                {sale.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-start gap-2 text-[11px]">
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug">
                        {item.qty}× {item.productName}
                      </p>
                      {(item.qty > 1 || item.variantLabel) && (
                        <p className="text-[10px] text-neutral-500">
                          {item.variantLabel ? `${item.variantLabel} · ` : ''}
                          {formatCurrency(item.unitPrice, settings.currency)} c/u
                        </p>
                      )}
                    </div>
                    <span className="font-semibold shrink-0">
                      {formatCurrency(item.total, settings.currency)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="space-y-1 text-[11px]">
                {(isFiscal || sale.discount > 0) && (
                  <div className="flex justify-between text-neutral-700">
                    <span>{isFiscal ? 'OP. GRAVADA' : 'SUBTOTAL'}</span>
                    <span>{formatCurrency(taxableBase, settings.currency)}</span>
                  </div>
                )}
                {isFiscal && (
                  <div className="flex justify-between text-neutral-700">
                    <span>IGV (18%)</span>
                    <span>{formatCurrency(igvAmount, settings.currency)}</span>
                  </div>
                )}
                {sale.discount > 0 && (
                  <div className="flex justify-between text-red-700 font-semibold">
                    <span>DESCUENTO</span>
                    <span>−{formatCurrency(sale.discount, settings.currency)}</span>
                  </div>
                )}
                <div className="flex justify-between items-baseline text-sm font-extrabold pt-1 border-t border-dashed border-neutral-300">
                  <span>TOTAL A PAGAR</span>
                  <span>{formatCurrency(sale.total, settings.currency)}</span>
                </div>
              </div>

              {sale.notes && (
                <div className="border-t border-dashed border-neutral-400 pt-2 text-[10px] text-neutral-700">
                  <span className="font-bold">Nota: </span>
                  {sale.notes}
                </div>
              )}

              {/* Fiscal QR or Internal Notice */}
              <div className="border-t border-dashed border-neutral-800 pt-3 text-center space-y-1.5">
                {isFiscal ? (
                  <>
                    <div
                      className="inline-block p-1.5 border border-neutral-200 bg-white"
                      dangerouslySetInnerHTML={{ __html: qrSvg }}
                    />
                    {sale.fiscalHash && (
                      <p className="text-[9px] text-neutral-500 break-all">
                        Hash: {sale.fiscalHash}
                      </p>
                    )}
                    <p className="text-[10px] text-neutral-600">
                      Representación impresa de la {docTitle.toLowerCase()}.
                    </p>
                  </>
                ) : (
                  <p className="text-[10px] text-neutral-500">
                    Documento de control interno — no válido como comprobante fiscal.
                  </p>
                )}
                <p className="text-[11px] font-bold pt-0.5">¡Gracias por su preferencia!</p>
              </div>
            </div>
          </div>

          {/* Dedicated Action Footer */}
          <div
            className="px-5 py-3.5 border-t space-y-2 shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={buildWhatsAppLink(sale)}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonStyles({ variant: 'secondary', size: 'md', fullWidth: true })}
              >
                <PaperPlaneTilt className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
              <Button
                variant="primary"
                size="md"
                fullWidth
                onClick={() => printSaleTicket(sale, settings, paperSize)}
                leftIcon={<Printer className="w-3.5 h-3.5" />}
              >
                Imprimir ({paperSize})
              </Button>
            </div>

            {sale.documentType === 'INTERNAL' && onUpgradeToFiscal && (
              <Button
                variant="accent"
                size="md"
                fullWidth
                leftIcon={<SealCheck className="w-4 h-4" />}
                onClick={() => {
                  onClose()
                  onUpgradeToFiscal(sale)
                }}
              >
                Emitir boleta o factura (CPE)
              </Button>
            )}

            {primaryAction}
          </div>
        </div>
      )}
    </Modal>
  )
}
