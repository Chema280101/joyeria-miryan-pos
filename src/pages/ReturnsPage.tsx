import { useMemo, useState, type FormEvent } from 'react'
import {
  ArrowCounterClockwise,
  Plus,
  Eye,
  SealCheck,
  Ticket,
  ArrowsClockwise,
  X,
} from '@phosphor-icons/react'
import {
  useBoutiqueStore,
  type ReturnCondition,
  type ReturnRecord,
  type ReturnResolution,
  type SinglePaymentMethod,
} from '@/store/useBoutiqueStore'
import { Button } from '@/components/ui/Button'
import { CheckboxInput, FormField, SearchInput, SelectInput, TextInput } from '@/components/ui/FormField'
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable'
import { FilterToolbar } from '@/components/ui/FilterToolbar'
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/ui/Modal'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { formatCurrency, formatDateTime, PAYMENT_CHANNELS } from '@/lib/utils'

const RESOLUTION_META: Record<
  ReturnResolution,
  { label: string; bg: string; color: string }
> = {
  CREDIT_NOTE: { label: 'Nota de Crédito', bg: '#eff6ff', color: '#1d4ed8' },
  STORE_CREDIT: { label: 'Vale en tienda', bg: 'var(--brand-accent-soft)', color: 'var(--brand-accent-text)' },
  EXCHANGE: { label: 'Cambio directo', bg: '#ecfdf5', color: '#047857' },
  REFUND: { label: 'Reembolso caja', bg: '#fef2f2', color: '#dc2626' },
}

const SINGLE_METHODS: SinglePaymentMethod[] = ['CASH', 'YAPE', 'PLIN', 'TRANSFER', 'CARD']

export function ReturnsPage() {
  const { sales, returnRecords, createReturnRecord, showToast } = useBoutiqueStore()

  const [resFilter, setResFilter] = useState<'ALL' | ReturnResolution>('ALL')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Modal Nueva Devolución
  const [createOpen, setCreateOpen] = useState(false)
  const [saleSearch, setSaleSearch] = useState('')
  const [selectedSaleId, setSelectedSaleId] = useState('')
  const [selectedItems, setSelectedItems] = useState<
    Record<number, { qty: number; condition: ReturnCondition; checked: boolean }>
  >({})
  const [resolution, setResolution] = useState<ReturnResolution>('STORE_CREDIT')
  const [refundMethod, setRefundMethod] = useState<SinglePaymentMethod>('CASH')
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [returnErrors, setReturnErrors] = useState<{
    saleId?: string
    items?: string
    reason?: string
  }>({})

  // Modal Detalle
  const [detailTarget, setDetailTarget] = useState<ReturnRecord | null>(null)

  const creditNotesCount = useMemo(
    () => returnRecords.filter((r) => Boolean(r.creditNoteSeries)).length,
    [returnRecords]
  )
  const vouchersCount = useMemo(
    () => returnRecords.filter((r) => Boolean(r.storeVoucherCode)).length,
    [returnRecords]
  )
  const totalReturned = useMemo(
    () => returnRecords.reduce((acc, r) => acc + r.totalAmount, 0),
    [returnRecords]
  )

  const filtered = useMemo(() => {
    return returnRecords.filter((r) => {
      if (resFilter !== 'ALL' && r.resolution !== resFilter) return false
      const q = search.trim().toLowerCase()
      if (!q) return true
      return (
        r.returnNumber.toLowerCase().includes(q) ||
        r.saleNumber.toLowerCase().includes(q) ||
        (r.originalFiscalSeries || '').toLowerCase().includes(q) ||
        (r.creditNoteSeries || '').toLowerCase().includes(q) ||
        (r.storeVoucherCode || '').toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q)
      )
    })
  }, [returnRecords, resFilter, search])

  const filteredSalesForPicker = useMemo(() => {
    const q = saleSearch.trim().toLowerCase()
    if (!q) return sales.slice(0, 30)
    return sales.filter(
      (s) =>
        s.saleNumber.toLowerCase().includes(q) ||
        (s.fiscalSeriesNumber || '').toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q)
    )
  }, [sales, saleSearch])

  const selectedSale = useMemo(
    () => sales.find((s) => s.id === selectedSaleId) || null,
    [sales, selectedSaleId]
  )

  const handleSelectSale = (id: string) => {
    setSelectedSaleId(id)
    setReturnErrors((prev) => ({ ...prev, saleId: undefined, items: undefined }))
    const sale = sales.find((s) => s.id === id)
    if (!sale) {
      setSelectedItems({})
      return
    }
    const init: Record<number, { qty: number; condition: ReturnCondition; checked: boolean }> = {}
    sale.items.forEach((item, idx) => {
      init[idx] = { qty: item.qty, condition: 'GOOD', checked: idx === 0 }
    })
    setSelectedItems(init)
    setResolution(sale.documentType !== 'INTERNAL' ? 'CREDIT_NOTE' : 'STORE_CREDIT')
  }

  const returnTotalPreview = useMemo(() => {
    if (!selectedSale) return 0
    return selectedSale.items.reduce((acc, item, idx) => {
      const sel = selectedItems[idx]
      if (!sel?.checked || sel.qty <= 0) return acc
      return acc + item.unitPrice * sel.qty
    }, 0)
  }, [selectedSale, selectedItems])

  const handleCreateReturn = async (e: FormEvent) => {
    e.preventDefault()
    const nextErrors: typeof returnErrors = {}
    if (!selectedSale) {
      nextErrors.saleId = 'Selecciona la venta original.'
    }
    const itemsToReturn = selectedSale
      ? selectedSale.items
          .map((item, idx) => {
            const sel = selectedItems[idx]
            if (!sel?.checked || sel.qty <= 0) return null
            return {
              productId: item.productId,
              variantId: item.variantId,
              productName: item.productName,
              variantLabel: item.variantLabel,
              qty: Math.min(item.qty, sel.qty),
              unitPrice: item.unitPrice,
              condition: sel.condition,
            }
          })
          .filter((x): x is NonNullable<typeof x> => x !== null)
      : []

    if (selectedSale && itemsToReturn.length === 0) {
      nextErrors.items = 'Marca al menos un producto a devolver.'
    }
    if (!reason.trim()) {
      nextErrors.reason = 'Ingresa el motivo de la devolución.'
    }
    if (Object.keys(nextErrors).length > 0) {
      setReturnErrors(nextErrors)
      return
    }
    if (!selectedSale) return

    setSubmitting(true)
    try {
      const created = await createReturnRecord({
        saleId: selectedSale.id,
        items: itemsToReturn,
        resolution,
        refundMethod: resolution === 'REFUND' ? refundMethod : undefined,
        reason: reason.trim() || 'Cambio o devolución en mostrador',
      })
      showToast(
        created.creditNoteSeries
          ? `Nota de Crédito ${created.creditNoteSeries} emitida`
          : created.storeVoucherCode
            ? `Devolución ${created.returnNumber} · Vale ${created.storeVoucherCode}`
            : `Devolución ${created.returnNumber} registrada`
      )
      setCreateOpen(false)
      setSelectedSaleId('')
      setSelectedItems({})
      setReason('')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al procesar devolución', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const columns: DataTableColumn<ReturnRecord>[] = [
    {
      key: 'returnNumber',
      header: 'Devolución',
      sortable: true,
      sortValue: (r) => r.createdAt,
      render: (r) => (
        <div>
          <span className="font-mono-num text-xs font-bold px-2 py-0.5 rounded-[4px] border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}>
            {r.returnNumber}
          </span>
          <p className="text-[11px] mt-1 font-mono-num" style={{ color: 'var(--text-muted)' }}>
            {formatDateTime(r.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: 'saleOrigin',
      header: 'Venta origen',
      render: (r) => (
        <div>
          <p className="text-xs font-mono-num font-bold" style={{ color: 'var(--text-primary)' }}>
            {r.originalFiscalSeries || r.saleNumber}
          </p>
          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {r.customerName}
          </p>
        </div>
      ),
    },
    {
      key: 'items',
      header: 'Artículos',
      render: (r) => (
        <div className="min-w-[180px]">
          <p className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
            {r.items
              .map((i) => `${i.qty}× ${i.productName} (${i.condition === 'GOOD' ? 'Reingresa' : 'Merma'})`)
              .join(', ')}
          </p>
          <p className="text-[11px] truncate max-w-[240px]" style={{ color: 'var(--text-muted)' }}>
            {r.reason}
          </p>
        </div>
      ),
    },
    {
      key: 'resolution',
      header: 'Resolución / Doc.',
      render: (r) => {
        const meta = RESOLUTION_META[r.resolution]
        return (
          <div>
            <span
              className="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[11px] font-bold"
              style={{ backgroundColor: meta.bg, color: meta.color }}
            >
              {meta.label}
            </span>
            {(r.creditNoteSeries || r.storeVoucherCode) && (
              <p className="text-[11px] font-mono-num font-semibold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                {r.creditNoteSeries || r.storeVoucherCode}
              </p>
            )}
          </div>
        )
      },
    },
    {
      key: 'totalAmount',
      header: 'Monto',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.totalAmount,
      render: (r) => (
        <span className="font-mono-num text-sm font-bold" style={{ color: 'var(--brand-accent)' }}>
          {formatCurrency(r.totalAmount)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Detalle',
      align: 'right',
      render: (r) => (
        <Button variant="secondary" size="sm" onClick={() => setDetailTarget(r)} aria-label={`Ver ${r.returnNumber}`}>
          <Eye className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Ver</span>
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            Cambios, Devoluciones y Notas de Crédito
          </h1>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Procesa cambios o devoluciones sin borrar ventas históricas: reingresa stock, emite Nota de Crédito o ajusta caja.
          </p>
        </div>
        <Button
          variant="accent"
          onClick={() => {
            if (sales[0]) handleSelectSale(sales[0].id)
            setCreateOpen(true)
          }}
        >
          <Plus className="w-4 h-4" />
          <span>Nueva devolución / cambio</span>
        </Button>
      </div>

      {/* Metric Strip */}
      <div className="metric-strip grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-subtle)]">
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Devoluciones / cambios
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
            {returnRecords.length}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Notas de Crédito (07)
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
            {creditNotesCount}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Vales emitidos
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
            {vouchersCount}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Monto acreditado
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1" style={{ color: 'var(--brand-accent)' }}>
            {formatCurrency(totalReturned)}
          </p>
        </div>
      </div>

      <FilterToolbar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val)
          setPage(1)
        }}
        searchPlaceholder="Buscar por N° devolución, venta, Nota de Crédito, vale o cliente..."
        resultsSummary={`${filtered.length} ${filtered.length === 1 ? 'registro' : 'registros'}`}
      >
        <SegmentedControl
          value={resFilter}
          onChange={(val) => {
            setResFilter(val)
            setPage(1)
          }}
          variant="accent"
          ariaLabel="Filtrar devoluciones por resolución"
          options={[
            { value: 'ALL', label: 'Todos' },
            { value: 'CREDIT_NOTE', label: 'Notas de Crédito' },
            { value: 'STORE_CREDIT', label: 'Vales' },
            { value: 'EXCHANGE', label: 'Cambios' },
            { value: 'REFUND', label: 'Reembolsos' },
          ]}
        />
      </FilterToolbar>

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(r) => r.id}
        pagination={{ page, pageSize, onPageChange: setPage, onPageSizeChange: setPageSize }}
        emptyTitle="Sin devoluciones ni cambios registrados"
        emptyDescription="Cuando un cliente cambie una pieza o solicite Nota de Crédito, podrás gestionarlo aquí sin alterar la venta original."
      />

      {/* Modal Nueva Devolución */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        labelledBy="return-create-title"
        maxWidthClass="max-w-2xl"
        noPadding
      >
        <ModalHeader
          id="return-create-title"
          title="Registrar cambio o devolución"
          subtitle="Selecciona la venta original, indica qué piezas regresan y elige cómo resolverlo."
          onClose={() => setCreateOpen(false)}
        />
        <form onSubmit={handleCreateReturn} noValidate className="flex flex-col flex-1 min-h-0">
          <ModalBody>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField label="Filtrar venta (N°, serie o cliente)" optional>
                {(a11y) => (
                  <SearchInput
                    {...a11y}
                    value={saleSearch}
                    onChange={setSaleSearch}
                    placeholder="Ej. NV-0001, B001, Camila..."
                  />
                )}
              </FormField>
              <FormField label="Venta original" required error={returnErrors.saleId}>
                {(a11y) => (
                  <SelectInput
                    {...a11y}
                    value={selectedSaleId}
                    onChange={(e) => handleSelectSale(e.target.value)}
                  >
                    <option value="">Selecciona una venta...</option>
                    {filteredSalesForPicker.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fiscalSeriesNumber || s.saleNumber} — {s.customerName} ({formatCurrency(s.total)})
                      </option>
                    ))}
                  </SelectInput>
                )}
              </FormField>
            </div>

            {selectedSale && (
              <div
                className="p-3.5 border space-y-2.5"
                style={{
                  borderColor: returnErrors.items ? '#dc2626' : 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-subtle)',
                  borderRadius: 'var(--radius-panel)',
                }}
              >
                <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                  Productos de {selectedSale.fiscalSeriesNumber || selectedSale.saleNumber}
                </p>
                <div className="space-y-2">
                  {selectedSale.items.map((item, idx) => {
                    const sel = selectedItems[idx] || { qty: item.qty, condition: 'GOOD', checked: false }
                    return (
                      <div
                        key={`${item.productId}-${idx}`}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 border text-xs"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: sel.checked ? 'var(--brand-accent)' : 'var(--border-subtle)',
                          borderRadius: 'var(--radius-control)',
                        }}
                      >
                        <label className="flex items-center gap-2.5 cursor-pointer flex-1">
                          <CheckboxInput
                            checked={sel.checked}
                            onChange={(e) => {
                              setSelectedItems((prev) => ({
                                ...prev,
                                [idx]: { ...sel, checked: e.target.checked },
                              }))
                              if (returnErrors.items) setReturnErrors((prev) => ({ ...prev, items: undefined }))
                            }}
                          />
                          <div>
                            <p className="font-semibold">{item.productName}</p>
                            <p className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              Comprado: {item.qty} u. · {formatCurrency(item.unitPrice)} c/u
                            </p>
                          </div>
                        </label>

                        {sel.checked && (
                          <div className="flex items-center gap-2">
                            <TextInput
                              compact
                              type="number"
                              inputMode="numeric"
                              min={1}
                              max={item.qty}
                              value={String(sel.qty)}
                              onChange={(e) =>
                                setSelectedItems((prev) => ({
                                  ...prev,
                                  [idx]: {
                                    ...sel,
                                    qty: Math.min(item.qty, Math.max(1, parseInt(e.target.value, 10) || 1)),
                                  },
                                }))
                              }
                              wrapperClassName="w-20"
                              className="font-mono-num text-center"
                              aria-label={`Cantidad a devolver de ${item.productName}`}
                            />
                            <SelectInput
                              compact
                              aria-label={`Condición de ${item.productName}`}
                              value={sel.condition}
                              onChange={(e) =>
                                setSelectedItems((prev) => ({
                                  ...prev,
                                  [idx]: { ...sel, condition: e.target.value as ReturnCondition },
                                }))
                              }
                              className="w-44"
                            >
                              <option value="GOOD">Apto (reingresa stock)</option>
                              <option value="DAMAGED">Dañado (a merma)</option>
                            </SelectInput>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>

                {returnErrors.items && (
                  <p role="alert" className="text-[11px] font-medium text-red-700">
                    {returnErrors.items}
                  </p>
                )}

                <div className="flex justify-between pt-2 border-t text-sm font-bold" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span>Total de la devolución</span>
                  <span className="font-mono-num" style={{ color: 'var(--brand-accent)' }}>
                    {formatCurrency(returnTotalPreview)}
                  </span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField label="Resolución">
                {(a11y) => (
                  <SelectInput
                    {...a11y}
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value as ReturnResolution)}
                  >
                    <option value="STORE_CREDIT">Generar vale de tienda</option>
                    <option value="CREDIT_NOTE">Emitir Nota de Crédito electrónica (07)</option>
                    <option value="EXCHANGE">Cambio directo por otro artículo</option>
                    <option value="REFUND">Reembolso de dinero (egreso en caja)</option>
                  </SelectInput>
                )}
              </FormField>

              {resolution === 'REFUND' ? (
                <FormField label="Medio de devolución">
                  {(a11y) => (
                    <SelectInput
                      {...a11y}
                      value={refundMethod}
                      onChange={(e) => setRefundMethod(e.target.value as SinglePaymentMethod)}
                    >
                      {SINGLE_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {PAYMENT_CHANNELS[m].label}
                        </option>
                      ))}
                    </SelectInput>
                  )}
                </FormField>
              ) : (
                <FormField label="Motivo del cambio / devolución" required error={returnErrors.reason}>
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      value={reason}
                      onChange={(e) => {
                        setReason(e.target.value)
                        if (returnErrors.reason) setReturnErrors((prev) => ({ ...prev, reason: undefined }))
                      }}
                      placeholder="Ej. Cambio de talla / modelo, regalo..."
                    />
                  )}
                </FormField>
              )}
            </div>

            {resolution === 'REFUND' && (
              <FormField label="Motivo del reembolso" required error={returnErrors.reason}>
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    value={reason}
                    onChange={(e) => {
                      setReason(e.target.value)
                      if (returnErrors.reason) setReturnErrors((prev) => ({ ...prev, reason: undefined }))
                    }}
                    placeholder="Ej. Producto con falla de fábrica..."
                  />
                )}
              </FormField>
            )}
          </ModalBody>

          <ModalFooter>
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="accent" loading={submitting}>
              {resolution === 'CREDIT_NOTE' ? (
                <SealCheck className="w-4 h-4" />
              ) : resolution === 'STORE_CREDIT' ? (
                <Ticket className="w-4 h-4" />
              ) : (
                <ArrowsClockwise className="w-4 h-4" />
              )}
              <span>{submitting ? 'Procesando...' : 'Confirmar devolución'}</span>
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* Modal Detalle */}
      <Modal
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        labelledBy="return-detail-title"
        maxWidthClass="max-w-lg"
        noPadding
      >
        {detailTarget && (
          <>
            <ModalHeader
              id="return-detail-title"
              title={`Devolución ${detailTarget.returnNumber}`}
              subtitle={`Venta origen: ${detailTarget.originalFiscalSeries || detailTarget.saleNumber} · ${detailTarget.customerName}`}
              onClose={() => setDetailTarget(null)}
            />
            <ModalBody className="text-xs">
              <div
                className="p-3 border space-y-1.5"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-subtle)',
                  borderRadius: 'var(--radius-panel)',
                }}
              >
                <div className="flex justify-between">
                  <span style={{ color: 'var(--text-muted)' }}>Resolución:</span>
                  <span className="font-bold">{RESOLUTION_META[detailTarget.resolution].label}</span>
                </div>
                {detailTarget.creditNoteSeries && (
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--text-muted)' }}>Nota de Crédito:</span>
                    <span className="font-mono-num font-bold">{detailTarget.creditNoteSeries}</span>
                  </div>
                )}
                {detailTarget.storeVoucherCode && (
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--text-muted)' }}>Código de vale:</span>
                    <span className="font-mono-num font-bold">{detailTarget.storeVoucherCode}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span style={{ color: 'var(--text-muted)' }}>Motivo:</span>
                  <span>{detailTarget.reason}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                {detailTarget.items.map((item, idx) => (
                  <div
                    key={`${item.productId}-${idx}`}
                    className="flex items-center justify-between px-3 py-2 border"
                    style={{ borderColor: 'var(--border-subtle)', borderRadius: 'var(--radius-control)' }}
                  >
                    <div>
                      <p className="font-semibold">{item.productName}</p>
                      <p style={{ color: 'var(--text-muted)' }}>
                        {item.qty} u. · {item.condition === 'GOOD' ? 'Reingresado al stock' : 'Registrado como merma'}
                      </p>
                    </div>
                    <span className="font-mono-num font-bold">{formatCurrency(item.total)}</span>
                  </div>
                ))}
              </div>

              {detailTarget.creditNoteHash && (
                <div className="p-2.5 border font-mono-num text-[11px]" style={{ borderColor: 'var(--border-subtle)', borderRadius: 'var(--radius-control)' }}>
                  Hash CPE: {detailTarget.creditNoteHash}
                </div>
              )}
            </ModalBody>
          </>
        )}
      </Modal>
    </div>
  )
}
