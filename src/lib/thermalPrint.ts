import type { Sale, StoreSettings } from '@/store/useBoutiqueStore'
import { formatCurrency, formatDateTime, PAYMENT_CHANNELS } from '@/lib/utils'

export type TicketPaperSize = '80mm' | '58mm' | 'A4'

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Generates a deterministic 21x21 QR-style SVG matrix from a string payload
 * (used for SUNAT CPE thermal ticket representation).
 */
export function buildQrSvg(payload: string, sizePx = 88): string {
  const n = 21
  let seed = 2166136261
  for (let i = 0; i < payload.length; i += 1) {
    seed ^= payload.charCodeAt(i)
    seed = Math.imul(seed, 16777619)
  }

  const isFinder = (r: number, c: number) => {
    const inTopLeft = r < 7 && c < 7
    const inTopRight = r < 7 && c >= n - 7
    const inBottomLeft = r >= n - 7 && c < 7
    return inTopLeft || inTopRight || inBottomLeft
  }

  const finderCell = (r: number, c: number) => {
    const lr = r >= n - 7 ? r - (n - 7) : r
    const lc = c >= n - 7 ? c - (n - 7) : c
    if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true
    if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true
    return false
  }

  const rects: string[] = []
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      let on = false
      if (isFinder(r, c)) {
        on = finderCell(r, c)
      } else if (r === 6 || c === 6) {
        on = (r + c) % 2 === 0
      } else {
        seed ^= (r * 31 + c * 17) & 0xff
        seed = Math.imul(seed, 16777619)
        on = ((seed >>> 16) & 1) === 1
      }
      if (on) {
        rects.push(`<rect x="${c}" y="${r}" width="1" height="1" />`)
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges" fill="#000">${rects.join('')}</svg>`
}

export function printSaleTicket(
  sale: Sale,
  settings: StoreSettings,
  paperSize: TicketPaperSize = '80mm'
): void {
  const isFiscal = sale.documentType !== 'INTERNAL'
  const docTitle =
    sale.documentType === 'INTERNAL'
      ? 'NOTA DE VENTA'
      : sale.documentType === 'BOLETA'
        ? 'BOLETA DE VENTA ELECTRÓNICA'
        : 'FACTURA ELECTRÓNICA'

  const series = sale.fiscalSeriesNumber || sale.saleNumber
  const taxableBase = isFiscal ? sale.total / 1.18 : sale.subtotal
  const igvAmount = isFiscal ? sale.total - taxableBase : 0

  const pageCss =
    paperSize === 'A4'
      ? '@page { size: A4 portrait; margin: 14mm; }'
      : `@page { size: ${paperSize} auto; margin: 2mm 3mm; }`

  const bodyWidth =
    paperSize === '58mm' ? '52mm' : paperSize === '80mm' ? '74mm' : '180mm'
  const baseFontSize =
    paperSize === '58mm' ? '10px' : paperSize === '80mm' ? '11.5px' : '12.5px'

  const itemsHtml = sale.items
    .map(
      (item) => `
      <tr>
        <td class="col-qty">${item.qty}</td>
        <td class="col-desc">
          <div class="item-name">${escapeHtml(item.productName)}</div>
          ${
            item.qty > 1 || item.variantLabel
              ? `<div class="item-sub">${item.variantLabel ? `${escapeHtml(item.variantLabel)} · ` : ''}${escapeHtml(formatCurrency(item.unitPrice, settings.currency))} c/u</div>`
              : ''
          }
        </td>
        <td class="col-total">${escapeHtml(formatCurrency(item.total, settings.currency))}</td>
      </tr>`
    )
    .join('')

  const paymentsText = sale.paymentBreakdown
    .map(
      (b) =>
        `${PAYMENT_CHANNELS[b.method].shortLabel}${
          sale.paymentBreakdown.length > 1
            ? ` (${formatCurrency(b.amount, settings.currency)})`
            : ''
        }`
    )
    .join(' + ')

  const qrSvg = isFiscal
    ? buildQrSvg(
        sale.fiscalQr ||
          `${settings.ruc}|${sale.documentType}|${series}|${igvAmount.toFixed(2)}|${sale.total.toFixed(2)}`,
        paperSize === '58mm' ? 76 : 92
      )
    : ''

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(docTitle)} ${escapeHtml(series)}</title>
  <style>
    ${pageCss}
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: ${
        paperSize === 'A4'
          ? "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
          : "'Courier New', ui-monospace, SFMono-Regular, Menlo, monospace"
      };
      font-size: ${baseFontSize};
      line-height: 1.38;
      color: #000;
      background: #fff;
      width: ${bodyWidth};
      margin: ${paperSize === 'A4' ? '0 auto' : '0'};
      -webkit-print-color-adjust: exact;
    }
    .center { text-align: center; }
    .right { text-align: right; }
    .bold { font-weight: 700; }
    .store-name { font-size: 1.2em; font-weight: 800; text-transform: uppercase; letter-spacing: 0.03em; }
    .muted { font-size: 0.88em; color: #333; }
    .rule { border-top: 1px dashed #000; margin: 7px 0; }
    .doc-box {
      border: 1px solid #000;
      padding: 5px 6px;
      margin: 7px 0;
      text-align: center;
    }
    .doc-title { font-weight: 800; font-size: 0.96em; letter-spacing: 0.03em; }
    .doc-series { font-weight: 800; font-size: 1.1em; margin-top: 2px; }
    .meta-row { display: flex; justify-content: space-between; gap: 6px; margin-bottom: 2px; }
    table { width: 100%; border-collapse: collapse; }
    th {
      text-align: left;
      font-size: 0.85em;
      text-transform: uppercase;
      border-bottom: 1px dashed #000;
      padding-bottom: 3px;
    }
    td { padding: 3.5px 0; vertical-align: top; }
    .col-qty { width: 26px; font-weight: 700; }
    .col-desc { padding-right: 6px; }
    .col-total { text-align: right; white-space: nowrap; font-weight: 600; }
    .item-name { font-weight: 600; }
    .item-sub { font-size: 0.84em; color: #333; }
    .total-row { font-size: 1.18em; font-weight: 800; padding-top: 4px; }
    .qr-wrap { margin-top: 8px; text-align: center; }
    .hash { font-size: 0.78em; word-break: break-all; margin-top: 4px; color: #333; }
    .footer { margin-top: 8px; text-align: center; font-size: 0.86em; }
  </style>
</head>
<body>
  <div class="center">
    <div class="store-name">${escapeHtml(settings.storeName)}</div>
    ${settings.razonSocial ? `<div class="muted">${escapeHtml(settings.razonSocial)}</div>` : ''}
    ${settings.ruc ? `<div class="muted bold">RUC: ${escapeHtml(settings.ruc)}</div>` : ''}
    ${settings.address ? `<div class="muted">${escapeHtml(settings.address)}</div>` : ''}
    ${settings.phone ? `<div class="muted">Tel: ${escapeHtml(settings.phone)}</div>` : ''}
  </div>

  <div class="doc-box">
    <div class="doc-title">${escapeHtml(docTitle)}</div>
    <div class="doc-series">${escapeHtml(series)}</div>
  </div>

  <div>
    <div class="meta-row"><span>Fecha:</span><span>${escapeHtml(formatDateTime(sale.createdAt))}</span></div>
    <div class="meta-row"><span>Cliente:</span><span class="bold">${escapeHtml(sale.customerName)}</span></div>
    ${
      sale.customerDocNumber && sale.customerDocNumber !== '00000000' && sale.customerDocNumber !== '-'
        ? `<div class="meta-row"><span>${sale.customerDocType === '6' ? 'RUC' : 'DNI'}:</span><span>${escapeHtml(sale.customerDocNumber)}</span></div>`
        : ''
    }
    <div class="meta-row"><span>Pago:</span><span>${escapeHtml(paymentsText)}</span></div>
  </div>

  <div class="rule"></div>

  <table>
    <thead>
      <tr>
        <th class="col-qty">Cant</th>
        <th class="col-desc">Descripción</th>
        <th class="col-total">Importe</th>
      </tr>
    </thead>
    <tbody>
      ${itemsHtml}
    </tbody>
  </table>

  <div class="rule"></div>

  <div>
    ${
      isFiscal || sale.discount > 0
        ? `<div class="meta-row"><span>${isFiscal ? 'OP. GRAVADA' : 'SUBTOTAL'}</span><span>${escapeHtml(formatCurrency(taxableBase, settings.currency))}</span></div>`
        : ''
    }
    ${
      isFiscal
        ? `<div class="meta-row"><span>IGV (18%)</span><span>${escapeHtml(formatCurrency(igvAmount, settings.currency))}</span></div>`
        : ''
    }
    ${
      sale.discount > 0
        ? `<div class="meta-row"><span>DESCUENTO</span><span>-${escapeHtml(formatCurrency(sale.discount, settings.currency))}</span></div>`
        : ''
    }
    <div class="meta-row total-row">
      <span>TOTAL A PAGAR</span>
      <span>${escapeHtml(formatCurrency(sale.total, settings.currency))}</span>
    </div>
  </div>

  ${
    sale.notes
      ? `<div class="rule"></div><div class="muted"><span class="bold">Nota:</span> ${escapeHtml(sale.notes)}</div>`
      : ''
  }

  ${
    isFiscal
      ? `
      <div class="rule"></div>
      <div class="qr-wrap">
        ${qrSvg}
        ${sale.fiscalHash ? `<div class="hash">Hash: ${escapeHtml(sale.fiscalHash)}</div>` : ''}
        <div class="muted" style="margin-top:4px;">Representación impresa de la ${escapeHtml(docTitle.toLowerCase())}.</div>
      </div>`
      : `
      <div class="rule"></div>
      <div class="center muted">Documento de control interno — no válido como comprobante fiscal.</div>`
  }

  <div class="footer">
    <div class="bold">¡Gracias por su preferencia!</div>
  </div>
</body>
</html>`

  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  iframe.setAttribute('aria-hidden', 'true')
  document.body.appendChild(iframe)

  const doc = iframe.contentWindow?.document
  if (!doc) {
    document.body.removeChild(iframe)
    window.print()
    return
  }

  doc.open()
  doc.write(html)
  doc.close()

  iframe.onload = () => {
    setTimeout(() => {
      iframe.contentWindow?.focus()
      iframe.contentWindow?.print()
      setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe)
        }
      }, 1500)
    }, 100)
  }
}
