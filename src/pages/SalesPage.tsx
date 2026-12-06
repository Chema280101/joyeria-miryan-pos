import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { X, DownloadSimple, Eye, SealCheck, Plus } from '@phosphor-icons/react'
import { useBoutiqueStore, type Sale } from '@/store/useBoutiqueStore'
import { Button, buttonStyles } from '@/components/ui/Button'
import { FormField, SelectInput, TextInput } from '@/components/ui/FormField'
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable'
import { FilterToolbar } from '@/components/ui/FilterToolbar'
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/ui/Modal'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SaleReceiptModal } from '@/components/SaleReceiptModal'
import { PaymentBrandIcon } from '@/components/ui/PaymentBrandIcon'
import { cn, formatCurrency, formatDateTime, PAYMENT_CHANNELS } from '@/lib/utils'

export function SalesPage() {
  const { sales, settings, upgradeSaleToFiscal, showToast } = useBoutiqueStore()
  const [filterDoc, setFilterDoc] = useState<'ALL' | 'INTERNAL' | 'FISCAL'>('ALL')
  const [filterPeriod, setFilterPeriod] = useState<'ALL' | 'TODAY' | '7D' | 'MONTH'>('ALL')
  const [filterMethod, setFilterMethod] = useState('ALL')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Modal emitir boleta/factura posterior
  const [upgradeTarget, setUpgradeTarget] = useState<Sale | null>(null)
  const [upType, setUpType] = useState<'BOLETA' | 'FACTURA'>('BOLETA')
  const [upName, setUpName] = useState('')
  const [upDoc, setUpDoc] = useState('')
  const [upErrors, setUpErrors] = useState<{ name?: string; doc?: string }>({})
  const [loading, setLoading] = useState(false)

  // Modal vista previa de voucher
  const [previewSale, setPreviewSale] = useState<Sale | null>(null)

  const filtered = useMemo(() => {
    const now = new Date()
    const todayStr = now.toISOString().slice(0, 10)
    const monthStr = todayStr.slice(0, 7)
    const sevenDaysAgo = new Date(now)
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6)
    const sevenDaysStr = sevenDaysAgo.toISOString().slice(0, 10)

    return sales.filter((s) => {
      const datePart = s.createdAt.slice(0, 10)
      if (filterPeriod === 'TODAY' && datePart !== todayStr) return false
      if (filterPeriod === '7D' && datePart < sevenDaysStr) return false
      if (filterPeriod === 'MONTH' && !datePart.startsWith(monthStr)) return false

      if (filterDoc === 'INTERNAL' && s.documentType !== 'INTERNAL') return false
      if (filterDoc === 'FISCAL' && s.documentType === 'INTERNAL') return false
      if (
        filterMethod !== 'ALL' &&
        !s.paymentBreakdown.some((b) => b.method === filterMethod)
      ) {
        return false
      }
      const q = search.toLowerCase().trim()
      if (!q) return true
      return (
        s.saleNumber.toLowerCase().includes(q) ||
        (s.fiscalSeriesNumber || '').toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        (s.customerDocNumber || '').toLowerCase().includes(q) ||
        s.items.some((i) => i.productName.toLowerCase().includes(q))
      )
    })
  }, [sales, filterPeriod, filterDoc, filterMethod, search])

  const filteredTotal = filtered.reduce((acc, s) => acc + s.total, 0)
  const filteredInternal = filtered.filter((s) => s.documentType === 'INTERNAL')
  const filteredFiscal = filtered.filter((s) => s.documentType !== 'INTERNAL')
  const filteredInternalCount = filteredInternal.length
  const filteredFiscalCount = filteredFiscal.length
  const filteredInternalTotal = filteredInternal.reduce((acc, s) => acc + s.total, 0)
  const filteredFiscalTotal = filteredFiscal.reduce((acc, s) => acc + s.total, 0)
  const filteredAvgTicket = filtered.length > 0 ? filteredTotal / filtered.length : 0

  const openUpgrade = (sale: Sale) => {
    setUpgradeTarget(sale)
    setUpType('BOLETA')
    setUpName(sale.customerName === 'Cliente Varios' ? '' : sale.customerName)
    setUpDoc(sale.customerDocNumber || '')
    setUpErrors({})
  }

  const handleUpgrade = async (e?: FormEvent) => {
    e?.preventDefault()
    if (!upgradeTarget) return
    const docTrim = upDoc.trim()
    const nextErrors: { name?: string; doc?: string } = {}
    if (upType === 'FACTURA') {
      if (!upName.trim()) {
        nextErrors.name = 'Ingresa la razón social.'
      }
      if (!/^\d{11}$/.test(docTrim)) {
        nextErrors.doc = 'Ingresa un RUC válido de 11 dígitos.'
      }
    } else if (docTrim && !/^\d{8}$/.test(docTrim)) {
      nextErrors.doc = 'El DNI debe tener 8 dígitos.'
    }
    setUpErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setLoading(true)
    try {
      const updated = await upgradeSaleToFiscal(upgradeTarget.id, upType, {
        docType: upType === 'FACTURA' ? '6' : '1',
        docNumber: upDoc.trim() || '-',
        name: upName.trim() || 'Cliente Varios',
      })
      showToast(`Comprobante ${updated.fiscalSeriesNumber} emitido`)
      setUpgradeTarget(null)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al emitir comprobante', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleExportCsv = () => {
    const headers = ['Fecha', 'Tipo', 'Serie', 'Cliente', 'Documento', 'MediosPago', 'Descuento', 'Total']
    const rows = filtered.map((s) => [
      `"${formatDateTime(s.createdAt)}"`,
      s.documentType === 'INTERNAL' ? 'Nota' : s.documentType,
      s.fiscalSeriesNumber || s.saleNumber,
      `"${s.customerName.replace(/"/g, '""')}"`,
      `"${s.customerDocNumber || '-'}"`,
      `"${s.paymentBreakdown
        .map((b) => `${PAYMENT_CHANNELS[b.method].shortLabel} ${b.amount.toFixed(2)}`)
        .join(' + ')}"`,
      s.discount.toFixed(2),
      s.total.toFixed(2),
    ])
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ventas-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    showToast(`Exportadas ${filtered.length} ventas a CSV`)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">Ventas y boletas</h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Notas de venta internas, boletas y facturas
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Button
            variant="secondary"
            size="md"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            leftIcon={<DownloadSimple className="w-3.5 h-3.5" />}
          >
            Exportar CSV
          </Button>
          <Link to="/pos" className={buttonStyles({ variant: 'accent', size: 'md' })}>
            <Plus className="w-4 h-4" />
            <span>Nueva venta</span>
          </Link>
        </div>
      </div>

      {/* Unified Summary Metric Strip */}
      <div className="metric-strip metric-strip-grid grid grid-cols-2 lg:grid-cols-4">
        <div className="p-4 space-y-1">
          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Operaciones
          </p>
          <div className="flex items-baseline gap-2">
            <p className="font-mono-num text-2xl font-bold">{filtered.length}</p>
            <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Prom. {formatCurrency(filteredAvgTicket, settings.currency)}
            </span>
          </div>
        </div>

        <div className="p-4 space-y-1">
          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Notas internas
          </p>
          <div className="flex items-baseline gap-2">
            <p className="font-mono-num text-2xl font-bold">{filteredInternalCount}</p>
            <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {formatCurrency(filteredInternalTotal, settings.currency)}
            </span>
          </div>
        </div>

        <div className="p-4 space-y-1">
          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Comprobantes (CPE)
          </p>
          <div className="flex items-baseline gap-2">
            <p className="font-mono-num text-2xl font-bold">{filteredFiscalCount}</p>
            <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {formatCurrency(filteredFiscalTotal, settings.currency)}
            </span>
          </div>
        </div>

        <div
          className="p-4 space-y-1 border-t-[2.5px]"
          style={{ borderTopColor: 'var(--brand-accent)' }}
        >
          <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            Total cobrado
          </p>
          <p className="font-mono-num text-2xl font-bold" style={{ color: 'var(--brand-accent)' }}>
            {formatCurrency(filteredTotal, settings.currency)}
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      {(() => {
        const activeFiltersCount =
          (filterDoc !== 'ALL' ? 1 : 0) +
          (filterPeriod !== 'ALL' ? 1 : 0) +
          (filterMethod !== 'ALL' ? 1 : 0) +
          (search.trim() !== '' ? 1 : 0)

        const resetFilters = () => {
          setFilterDoc('ALL')
          setFilterPeriod('ALL')
          setFilterMethod('ALL')
          setSearch('')
          setPage(1)
        }

        return (
          <FilterToolbar
            searchValue={search}
            onSearchChange={(val) => {
              setSearch(val)
              setPage(1)
            }}
            searchPlaceholder="Buscar cliente, DNI/RUC, serie o artículo..."
            searchAriaLabel="Buscar cliente, documento, serie o artículo"
            activeFiltersCount={activeFiltersCount}
            onResetFilters={resetFilters}
            resultsSummary={
              activeFiltersCount > 0
                ? `${filtered.length} de ${sales.length} operaciones coinciden`
                : undefined
            }
          >
            <SegmentedControl
              value={filterDoc}
              onChange={(val) => {
                setFilterDoc(val)
                setPage(1)
              }}
              ariaLabel="Filtrar por tipo de comprobante"
              options={[
                { value: 'ALL', label: 'Todas' },
                { value: 'INTERNAL', label: 'Notas internas' },
                { value: 'FISCAL', label: 'Boletas y facturas' },
              ]}
            />

            <SelectInput
              compact
              aria-label="Filtrar por período"
              value={filterPeriod}
              onChange={(e) => {
                setFilterPeriod(e.target.value as typeof filterPeriod)
                setPage(1)
              }}
              className="w-auto"
            >
              <option value="ALL">Todo el historial</option>
              <option value="TODAY">Solo hoy</option>
              <option value="7D">Últimos 7 días</option>
              <option value="MONTH">Este mes</option>
            </SelectInput>

            <SelectInput
              compact
              aria-label="Filtrar por medio de pago"
              value={filterMethod}
              onChange={(e) => {
                setFilterMethod(e.target.value)
                setPage(1)
              }}
              className="w-auto"
            >
              <option value="ALL">Todos los medios</option>
              <option value="YAPE">Yape</option>
              <option value="PLIN">Plin</option>
              <option value="CASH">Efectivo</option>
              <option value="CARD">Tarjeta</option>
              <option value="TRANSFER">Transferencia</option>
            </SelectInput>
          </FilterToolbar>
        )
      })()}

      {/* Sortable & Paginated Ledger Table */}
      <DataTable<Sale>
        data={filtered}
        keyExtractor={(s) => s.id}
        onRowClick={(s) => setPreviewSale(s)}
        emptyTitle="No se encontraron operaciones"
        emptyDescription="Prueba cambiando los filtros o el término de búsqueda."
        emptyAction={
          (filterDoc !== 'ALL' ||
            filterPeriod !== 'ALL' ||
            filterMethod !== 'ALL' ||
            search.trim() !== '') && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setFilterDoc('ALL')
                setFilterPeriod('ALL')
                setFilterMethod('ALL')
                setSearch('')
                setPage(1)
              }}
            >
              Limpiar filtros
            </Button>
          )
        }
        pagination={{
          page,
          pageSize,
          onPageChange: setPage,
          onPageSizeChange: (nextSize) => {
            setPageSize(nextSize)
            setPage(1)
          },
          pageSizeOptions: [10, 20, 50],
          itemLabel: 'ventas',
        }}
        columns={
          [
            {
              key: 'doc',
              header: 'Documento',
              sortable: true,
              sortValue: (s) => s.fiscalSeriesNumber || s.saleNumber,
              cellClassName: 'whitespace-nowrap',
              render: (s) => {
                const isInternal = s.documentType === 'INTERNAL'
                return (
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num font-semibold">
                        {s.fiscalSeriesNumber || s.saleNumber}
                      </span>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0"
                        style={
                          isInternal
                            ? {
                                backgroundColor: 'var(--bg-muted)',
                                color: 'var(--text-secondary)',
                              }
                            : {
                                backgroundColor: 'var(--brand-accent-soft)',
                                color: 'var(--brand-accent-text)',
                              }
                        }
                      >
                        {isInternal ? 'Nota' : s.documentType}
                      </span>
                    </div>
                    {!isInternal && s.saleNumber && (
                      <p className="font-mono-num text-[10px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        Ref. {s.saleNumber}
                      </p>
                    )}
                  </div>
                )
              },
            },
            {
              key: 'date',
              header: 'Fecha y hora',
              sortable: true,
              sortValue: (s) => s.createdAt,
              cellClassName: 'font-mono-num whitespace-nowrap',
              render: (s) => {
                const d = new Date(s.createdAt)
                const dateLabel = d.toLocaleDateString('es-PE', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })
                const timeLabel = d.toLocaleTimeString('es-PE', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
                return (
                  <div>
                    <p className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                      {dateLabel}
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {timeLabel}
                    </p>
                  </div>
                )
              },
            },
            {
              key: 'customer',
              header: 'Cliente',
              sortable: true,
              sortValue: (s) => s.customerName,
              cellClassName: 'whitespace-nowrap',
              render: (s) => {
                const isGeneric = s.customerName === 'Cliente Varios'
                return (
                  <div>
                    <p
                      className={cn('text-[13px]', isGeneric ? 'font-normal' : 'font-semibold')}
                      style={{ color: isGeneric ? 'var(--text-secondary)' : 'var(--text-primary)' }}
                    >
                      {s.customerName}
                    </p>
                    {s.customerDocNumber && (
                      <p className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {s.customerDocType === '6' ? 'RUC' : 'DNI'} {s.customerDocNumber}
                      </p>
                    )}
                  </div>
                )
              },
            },
            {
              key: 'items',
              header: 'Artículos',
              cellClassName: 'max-w-[260px]',
              render: (s) => {
                const first = s.items[0]
                const extraCount = s.items.length - 1
                const totalUnits = s.items.reduce((acc, i) => acc + i.qty, 0)
                return (
                  <div className="flex items-center gap-1.5 min-w-0">
                    <p
                      className="truncate text-[13px]"
                      style={{ color: 'var(--text-secondary)' }}
                      title={s.items.map((i) => `${i.qty}× ${i.productName}`).join(', ')}
                    >
                      {first ? `${first.qty}× ${first.productName}` : 'Sin artículos'}
                    </p>
                    {extraCount > 0 && (
                      <span
                        className="shrink-0 font-mono-num text-[10px] font-semibold px-1.5 py-0.5 rounded"
                        style={{
                          backgroundColor: 'var(--bg-muted)',
                          color: 'var(--text-secondary)',
                        }}
                        title={`${totalUnits} unidades en total`}
                      >
                        +{extraCount}
                      </span>
                    )}
                  </div>
                )
              },
            },
            {
              key: 'payment',
              header: 'Pago',
              cellClassName: 'whitespace-nowrap',
              render: (s) => (
                <div className="flex flex-wrap gap-1">
                  {s.paymentBreakdown.map((b, i) => {
                    const info = PAYMENT_CHANNELS[b.method]
                    return (
                      <span
                        key={`${b.method}-${i}`}
                        className="inline-flex items-center gap-1.5 font-mono-num text-[11px] font-semibold px-2 py-0.5 rounded-md"
                        style={{
                          backgroundColor: info.bgSoft,
                          color: info.color,
                        }}
                      >
                        <PaymentBrandIcon method={b.method} size="xs" />
                        <span>
                          {info.shortLabel} {formatCurrency(b.amount, settings.currency)}
                        </span>
                      </span>
                    )
                  })}
                </div>
              ),
            },
            {
              key: 'total',
              header: 'Importe',
              align: 'right',
              sortable: true,
              sortValue: (s) => s.total,
              cellClassName: 'font-mono-num whitespace-nowrap',
              render: (s) => (
                <div>
                  <p className="font-bold text-[13px]">{formatCurrency(s.total, settings.currency)}</p>
                  {s.discount > 0 && (
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      Desc. -{formatCurrency(s.discount, settings.currency)}
                    </p>
                  )}
                </div>
              ),
            },
            {
              key: 'actions',
              header: 'Acciones',
              align: 'right',
              cellClassName: 'whitespace-nowrap',
              render: (s) => (
                <div
                  className="inline-flex items-center gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setPreviewSale(s)}
                    leftIcon={<Eye className="w-3.5 h-3.5" />}
                  >
                    Ticket
                  </Button>
                  {s.documentType === 'INTERNAL' && (
                    <Button
                      variant="accent"
                      size="sm"
                      onClick={() => openUpgrade(s)}
                      leftIcon={<SealCheck className="w-3.5 h-3.5" />}
                    >
                      Emitir CPE
                    </Button>
                  )}
                </div>
              ),
            },
          ] satisfies DataTableColumn<Sale>[]
        }
        mobileCardRender={(s) => (
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-mono-num text-xs font-bold truncate">{s.saleNumber}</p>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {formatDateTime(s.createdAt)}
                </p>
              </div>
              <span className="font-mono-num text-base font-bold shrink-0" style={{ color: 'var(--brand-accent)' }}>
                {formatCurrency(s.total, settings.currency)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium truncate">{s.customerName || 'Cliente Varios'}</span>
              <span
                className="font-mono-num text-[10.5px] font-semibold px-2 py-0.5 rounded-[4px] border shrink-0"
                style={{
                  backgroundColor: s.documentType === 'INTERNAL' ? 'var(--bg-subtle)' : 'var(--brand-accent-soft)',
                  borderColor: 'var(--border-subtle)',
                  color: s.documentType === 'INTERNAL' ? 'var(--text-secondary)' : 'var(--brand-accent-text)',
                }}
              >
                {s.documentType === 'INTERNAL' ? 'Nota venta' : s.documentType}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex flex-wrap gap-1 min-w-0">
                {s.paymentBreakdown.map((b, i) => {
                  const info = PAYMENT_CHANNELS[b.method]
                  return (
                    <span
                      key={`${b.method}-${i}`}
                      className="inline-flex items-center gap-1 font-mono-num text-[10.5px] font-semibold px-1.5 py-0.5 rounded"
                      style={{ backgroundColor: info.bgSoft, color: info.color }}
                    >
                      <PaymentBrandIcon method={b.method} size="xs" />
                      <span>{info.shortLabel}</span>
                    </span>
                  )
                })}
              </div>

              <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPreviewSale(s)}
                  leftIcon={<Eye className="w-3.5 h-3.5" />}
                >
                  Ticket
                </Button>
                {s.documentType === 'INTERNAL' && (
                  <Button
                    variant="accent"
                    size="sm"
                    onClick={() => openUpgrade(s)}
                    leftIcon={<SealCheck className="w-3.5 h-3.5" />}
                  >
                    CPE
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      />

      {/* Voucher Preview Modal */}
      <SaleReceiptModal
        sale={previewSale}
        onClose={() => setPreviewSale(null)}
        onUpgradeToFiscal={openUpgrade}
        labelledBy="sales-preview-title"
      />

      {/* Upgrade to Fiscal CPE Modal */}
      <Modal
        open={Boolean(upgradeTarget)}
        onClose={() => setUpgradeTarget(null)}
        maxWidthClass="max-w-md"
        labelledBy="sales-upgrade-title"
        noPadding
      >
        {upgradeTarget && (
          <>
            <ModalHeader
              id="sales-upgrade-title"
              title="Emitir comprobante electrónico"
              subtitle={
                <span className="font-mono-num">
                  Origen: {upgradeTarget.saleNumber} · {formatCurrency(upgradeTarget.total, settings.currency)}
                </span>
              }
              onClose={() => setUpgradeTarget(null)}
            />

            <form onSubmit={handleUpgrade} noValidate className="flex flex-col flex-1 min-h-0">
              <ModalBody>
                <div className="grid grid-cols-2 gap-2">
                  {(['BOLETA', 'FACTURA'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setUpType(t)
                        setUpErrors({})
                      }}
                      className="py-2.5 px-3 border text-xs font-semibold cursor-pointer touch-manipulation transition-colors"
                      style={{
                        borderRadius: 'var(--radius-control)',
                        ...(upType === t
                          ? {
                              backgroundColor: 'var(--brand-accent-soft)',
                              color: 'var(--brand-accent-text)',
                              borderColor: 'var(--brand-accent)',
                            }
                          : {
                              backgroundColor: 'var(--bg-subtle)',
                              borderColor: 'var(--border-subtle)',
                            }),
                      }}
                    >
                      {t === 'BOLETA'
                        ? `Boleta (${settings.boletaSerie})`
                        : `Factura (${settings.facturaSerie})`}
                    </button>
                  ))}
                </div>

                <FormField
                  id="up-name"
                  label={upType === 'FACTURA' ? 'Razón social' : 'Nombre del cliente'}
                  required={upType === 'FACTURA'}
                  optional={upType === 'BOLETA'}
                  error={upErrors.name}
                >
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      compact
                      value={upName}
                      onChange={(e) => {
                        setUpName(e.target.value)
                        if (upErrors.name) setUpErrors((prev) => ({ ...prev, name: undefined }))
                      }}
                      placeholder={upType === 'FACTURA' ? 'Empresa S.A.C.' : 'Cliente Varios'}
                    />
                  )}
                </FormField>

                <FormField
                  id="up-doc"
                  label={upType === 'FACTURA' ? 'RUC (11 dígitos)' : 'DNI'}
                  required={upType === 'FACTURA'}
                  optional={upType === 'BOLETA'}
                  error={upErrors.doc}
                >
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      compact
                      inputMode="numeric"
                      maxLength={upType === 'FACTURA' ? 11 : 8}
                      value={upDoc}
                      onChange={(e) => {
                        setUpDoc(e.target.value.replace(/\D/g, ''))
                        if (upErrors.doc) setUpErrors((prev) => ({ ...prev, doc: undefined }))
                      }}
                      placeholder={upType === 'FACTURA' ? '20600000001' : '8 dígitos'}
                      className="font-mono-num"
                    />
                  )}
                </FormField>
              </ModalBody>

              <ModalFooter>
                <Button type="button" variant="secondary" size="md" onClick={() => setUpgradeTarget(null)}>
                  Cancelar
                </Button>
                <Button type="submit" variant="accent" size="md" loading={loading}>
                  {loading ? 'Emitiendo...' : `Generar ${upType.toLowerCase()}`}
                </Button>
              </ModalFooter>
            </form>
          </>
        )}
      </Modal>
    </div>
  )
}
