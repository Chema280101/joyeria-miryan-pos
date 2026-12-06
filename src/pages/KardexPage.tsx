import { useMemo, useState, type FormEvent } from 'react'
import {
  ArrowsLeftRight,
  Plus,
  ClipboardText,
  CheckCircle,
  Barcode,
  X,
} from '@phosphor-icons/react'
import {
  useBoutiqueStore,
  type StockMovement,
  type StockMovementType,
} from '@/store/useBoutiqueStore'
import { Button } from '@/components/ui/Button'
import { FormField, SelectInput, TextInput } from '@/components/ui/FormField'
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable'
import { FilterToolbar } from '@/components/ui/FilterToolbar'
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/ui/Modal'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { formatDateTime } from '@/lib/utils'

const TYPE_META: Record<
  StockMovementType,
  { label: string; bg: string; color: string }
> = {
  SALE: { label: 'Venta', bg: '#eff6ff', color: '#1d4ed8' },
  PURCHASE: { label: 'Compra', bg: '#ecfdf5', color: '#047857' },
  ADJUSTMENT: { label: 'Ajuste', bg: '#f3f4f6', color: '#374151' },
  SHRINKAGE: { label: 'Merma', bg: '#fef2f2', color: '#dc2626' },
  LAYAWAY: { label: 'Separado', bg: '#faf5ff', color: '#7e22ce' },
  RETURN: { label: 'Devolución', bg: '#fffbeb', color: '#b45309' },
  COUNT: { label: 'Conteo físico', bg: '#ecfeff', color: '#0e7490' },
}

export function KardexPage() {
  const {
    products,
    stockMovements,
    inventoryCounts,
    recordStockAdjustment,
    applyInventoryCount,
    showToast,
  } = useBoutiqueStore()

  const [tab, setTab] = useState<'KARDEX' | 'COUNT'>('KARDEX')
  const [typeFilter, setTypeFilter] = useState<'ALL' | StockMovementType>('ALL')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(12)

  // Modal Ajuste / Merma
  const [adjOpen, setAdjOpen] = useState(false)
  const [adjProductId, setAdjProductId] = useState('')
  const [adjKind, setAdjKind] = useState<'SHRINKAGE' | 'IN' | 'OUT'>('SHRINKAGE')
  const [adjQty, setAdjQty] = useState('1')
  const [adjReason, setAdjReason] = useState('')

  // Toma de Inventario
  const [countSearch, setCountSearch] = useState('')
  const [countedMap, setCountedMap] = useState<Record<string, number>>({})
  const [countNotes, setCountNotes] = useState('')
  const [countPage, setCountPage] = useState(1)
  const [countPageSize, setCountPageSize] = useState(12)

  const totalEntries = useMemo(
    () => stockMovements.filter((m) => m.quantityChange > 0).reduce((acc, m) => acc + m.quantityChange, 0),
    [stockMovements]
  )
  const totalExits = useMemo(
    () =>
      stockMovements
        .filter((m) => m.quantityChange < 0)
        .reduce((acc, m) => acc + Math.abs(m.quantityChange), 0),
    [stockMovements]
  )
  const shrinkageCount = useMemo(
    () =>
      stockMovements
        .filter((m) => m.type === 'SHRINKAGE')
        .reduce((acc, m) => acc + Math.abs(m.quantityChange), 0),
    [stockMovements]
  )

  const filteredMovements = useMemo(() => {
    return stockMovements.filter((m) => {
      if (typeFilter !== 'ALL' && m.type !== typeFilter) return false
      const q = search.trim().toLowerCase()
      if (!q) return true
      return (
        m.productName.toLowerCase().includes(q) ||
        m.sku.toLowerCase().includes(q) ||
        (m.reference || '').toLowerCase().includes(q) ||
        (m.reason || '').toLowerCase().includes(q)
      )
    })
  }, [stockMovements, typeFilter, search])

  const filteredCountProducts = useMemo(() => {
    const q = countSearch.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q)
    )
  }, [products, countSearch])

  const pendingDiscrepancies = useMemo(() => {
    return Object.entries(countedMap).filter(([prodId, val]) => {
      const p = products.find((x) => x.id === prodId)
      return p && val !== p.stock
    }).length
  }, [countedMap, products])

  const [adjErrors, setAdjErrors] = useState<{
    productId?: string
    qty?: string
    reason?: string
  }>({})

  const handleSaveAdjustment = (e: FormEvent) => {
    e.preventDefault()
    const nextErrors: typeof adjErrors = {}
    if (!adjProductId) {
      nextErrors.productId = 'Selecciona un producto.'
    }
    const qty = parseInt(adjQty, 10)
    if (!qty || qty < 1) {
      nextErrors.qty = 'Ingresa una cantidad mayor a 0.'
    }
    if (!adjReason.trim()) {
      nextErrors.reason = 'Ingresa el motivo del movimiento.'
    }
    if (Object.keys(nextErrors).length > 0) {
      setAdjErrors(nextErrors)
      return
    }
    const quantityChange = adjKind === 'IN' ? qty : -qty
    const type = adjKind === 'SHRINKAGE' ? 'SHRINKAGE' : 'ADJUSTMENT'
    try {
      recordStockAdjustment({
        productId: adjProductId,
        type,
        quantityChange,
        reason: adjReason.trim(),
      })
      showToast('Movimiento registrado en Kardex')
      setAdjOpen(false)
      setAdjQty('1')
      setAdjReason('')
      setAdjErrors({})
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al registrar ajuste', 'error')
    }
  }

  const handleBarcodeScan = (e: FormEvent) => {
    e.preventDefault()
    const q = countSearch.trim().toLowerCase()
    if (!q) return
    const exact = products.find(
      (p) => (p.barcode || '').toLowerCase() === q || p.sku.toLowerCase() === q
    )
    if (exact) {
      setCountedMap((prev) => ({
        ...prev,
        [exact.id]: (prev[exact.id] ?? 0) + 1,
      }))
      showToast(`+1 contado: ${exact.name}`)
      setCountSearch('')
    }
  }

  const handleApplyCount = () => {
    const entries = Object.entries(countedMap).map(([productId, countedStock]) => ({
      productId,
      countedStock: Math.max(0, countedStock),
    }))
    if (entries.length === 0) {
      showToast('Ingresa el conteo físico de al menos un producto.', 'error')
      return
    }
    const record = applyInventoryCount({
      items: entries,
      notes: countNotes,
    })
    showToast(
      `Conteo ${record.code} aplicado (${record.totalDiscrepancies} diferencias ajustadas)`
    )
    setCountedMap({})
    setCountNotes('')
  }

  const columns: DataTableColumn<StockMovement>[] = [
    {
      key: 'createdAt',
      header: 'Fecha / Ref.',
      sortable: true,
      sortValue: (m) => m.createdAt,
      render: (m) => (
        <div>
          <p className="text-xs font-mono-num font-semibold" style={{ color: 'var(--text-primary)' }}>
            {formatDateTime(m.createdAt)}
          </p>
          <p className="text-[11px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
            {m.reference || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'product',
      header: 'Producto',
      sortable: true,
      sortValue: (m) => m.productName,
      render: (m) => (
        <div>
          <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            {m.productName}
          </p>
          <p className="text-[11px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
            {m.sku} {m.variantLabel ? `· ${m.variantLabel}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Tipo',
      render: (m) => {
        const meta = TYPE_META[m.type]
        return (
          <span
            className="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[11px] font-bold"
            style={{ backgroundColor: meta.bg, color: meta.color }}
          >
            {meta.label}
          </span>
        )
      },
    },
    {
      key: 'change',
      header: 'Movimiento',
      align: 'right',
      sortable: true,
      sortValue: (m) => m.quantityChange,
      render: (m) => (
        <span
          className="font-mono-num text-sm font-bold"
          style={{
            color:
              m.quantityChange > 0
                ? '#047857'
                : m.quantityChange < 0
                  ? '#dc2626'
                  : 'var(--text-muted)',
          }}
        >
          {m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange}
        </span>
      ),
    },
    {
      key: 'balance',
      header: 'Stock Ant. → Nuevo',
      align: 'right',
      render: (m) => (
        <span className="font-mono-num text-xs" style={{ color: 'var(--text-secondary)' }}>
          {m.previousStock} → <strong style={{ color: 'var(--text-primary)' }}>{m.newStock}</strong>
        </span>
      ),
    },
    {
      key: 'reason',
      header: 'Motivo / Detalle',
      render: (m) => (
        <p className="text-xs max-w-[260px] truncate" style={{ color: 'var(--text-secondary)' }}>
          {m.reason || '—'}
        </p>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            Kardex y Toma de Inventario
          </h1>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Auditoría de entradas, salidas, mermas por rotura y conteo físico con ajuste automático.
          </p>
        </div>
        <Button
          variant="accent"
          onClick={() => {
            setAdjProductId(products[0]?.id || '')
            setAdjOpen(true)
          }}
        >
          <Plus className="w-4 h-4" />
          <span>Registrar ajuste / merma</span>
        </Button>
      </div>

      {/* Metric Strip */}
      <div className="metric-strip grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-subtle)]">
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Movimientos Kardex
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
            {stockMovements.length}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Entradas acumuladas
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1 text-emerald-700">
            +{totalEntries} u.
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Salidas acumuladas
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
            -{totalExits} u.
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Mermas registradas
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1 text-rose-600">
            {shrinkageCount} u.
          </p>
        </div>
      </div>

      <FilterToolbar
        searchValue={tab === 'KARDEX' ? search : undefined}
        onSearchChange={
          tab === 'KARDEX'
            ? (val) => {
                setSearch(val)
                setPage(1)
              }
            : undefined
        }
        searchPlaceholder="Buscar por producto, SKU, referencia o motivo..."
        topRow={
          <SegmentedControl
            value={tab}
            onChange={(val) => setTab(val)}
            variant="accent"
            ariaLabel="Modo de Kardex"
            options={[
              { value: 'KARDEX', label: 'Historial Kardex' },
              { value: 'COUNT', label: 'Toma de inventario', count: inventoryCounts.length },
            ]}
          />
        }
      >
        {tab === 'KARDEX' && (
          <SegmentedControl
            value={typeFilter}
            onChange={(val) => {
              setTypeFilter(val)
              setPage(1)
            }}
            ariaLabel="Filtrar movimientos por tipo"
            options={[
              { value: 'ALL', label: 'Todos' },
              { value: 'SALE', label: 'Ventas' },
              { value: 'PURCHASE', label: 'Compras' },
              { value: 'LAYAWAY', label: 'Separados' },
              { value: 'RETURN', label: 'Devoluciones' },
              { value: 'SHRINKAGE', label: 'Mermas' },
              { value: 'ADJUSTMENT', label: 'Ajustes' },
              { value: 'COUNT', label: 'Conteos' },
            ]}
          />
        )}
      </FilterToolbar>

      {tab === 'KARDEX' ? (
        <DataTable
          data={filteredMovements}
          columns={columns}
          keyExtractor={(m) => m.id}
          pagination={{ page, pageSize, onPageChange: setPage, onPageSizeChange: setPageSize }}
          emptyTitle="Sin movimientos en el Kardex"
          emptyDescription="Las ventas, compras, separados, devoluciones y ajustes aparecerán aquí automáticamente."
        />
      ) : (
        <div className="space-y-4">
          <div className="panel p-4 space-y-4">
            <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
              <form onSubmit={handleBarcodeScan} noValidate className="flex items-center gap-2 flex-1 max-w-xl">
                <TextInput
                  value={countSearch}
                  onChange={(e) => setCountSearch(e.target.value)}
                  leftAddon={<Barcode className="w-4 h-4" />}
                  placeholder="Escanea código de barras / SKU + Enter para sumar +1, o filtra..."
                  aria-label="Escanear código de barras o SKU"
                  wrapperClassName="flex-1"
                />
                <Button type="submit" variant="secondary">
                  Sumar +1
                </Button>
              </form>

              <div className="flex flex-wrap items-center gap-2">
                <TextInput
                  value={countNotes}
                  onChange={(e) => setCountNotes(e.target.value)}
                  placeholder="Nota del conteo (ej. Vitrina 1)"
                  aria-label="Nota del conteo"
                  wrapperClassName="w-56"
                />
                <Button variant="accent" onClick={handleApplyCount}>
                  <CheckCircle className="w-4 h-4" />
                  <span>
                    Aplicar conteo ({pendingDiscrepancies} dif.)
                  </span>
                </Button>
              </div>
            </div>

            <DataTable
              data={filteredCountProducts}
              keyExtractor={(p) => p.id}
              compact
              embedded
              className="border rounded-[var(--radius-panel)]"
              pagination={{
                page: countPage,
                pageSize: countPageSize,
                onPageChange: setCountPage,
                onPageSizeChange: (next) => {
                  setCountPageSize(next)
                  setCountPage(1)
                },
                itemLabel: 'productos',
              }}
              emptyTitle="Sin productos que coincidan"
              columns={[
                {
                  key: 'product',
                  header: 'Producto / SKU',
                  sortable: true,
                  sortValue: (p) => p.name,
                  render: (p) => (
                    <div>
                      <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>{p.name}</p>
                      <p className="text-[11px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                        {p.sku} {p.barcode ? `· ${p.barcode}` : ''}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'systemStock',
                  header: 'Stock sistema',
                  align: 'right',
                  sortable: true,
                  sortValue: (p) => p.stock,
                  cellClassName: 'font-mono-num font-semibold',
                  render: (p) => p.stock,
                },
                {
                  key: 'countedStock',
                  header: 'Conteo físico',
                  align: 'right',
                  render: (p) => {
                    const hasValue = countedMap[p.id] !== undefined
                    return (
                      <TextInput
                        compact
                        type="number"
                        min={0}
                        value={hasValue ? String(countedMap[p.id]) : ''}
                        placeholder={String(p.stock)}
                        onChange={(e) => {
                          const raw = e.target.value
                          if (raw === '') {
                            setCountedMap((prev) => {
                              const next = { ...prev }
                              delete next[p.id]
                              return next
                            })
                          } else {
                            setCountedMap((prev) => ({
                              ...prev,
                              [p.id]: Math.max(0, parseInt(raw, 10) || 0),
                            }))
                          }
                        }}
                        wrapperClassName="w-24 ml-auto"
                        className="text-right font-mono-num"
                        aria-label={`Conteo físico de ${p.name}`}
                      />
                    )
                  },
                },
                {
                  key: 'diff',
                  header: 'Diferencia',
                  align: 'right',
                  cellClassName: 'font-mono-num font-bold',
                  render: (p) => {
                    const hasValue = countedMap[p.id] !== undefined
                    const counted = hasValue ? countedMap[p.id] : p.stock
                    const diff = counted - p.stock
                    return (
                      <span
                        style={{
                          color: diff > 0 ? '#047857' : diff < 0 ? '#dc2626' : 'var(--text-muted)',
                        }}
                      >
                        {diff > 0 ? `+${diff}` : diff}
                      </span>
                    )
                  },
                },
              ]}
            />
          </div>

          {inventoryCounts.length > 0 && (
            <div className="panel p-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                <ClipboardText className="w-4 h-4" />
                <span>Historial de tomas de inventario</span>
              </p>
              <div className="space-y-1.5">
                {inventoryCounts.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between px-3 py-2 border text-xs"
                    style={{ borderColor: 'var(--border-subtle)', borderRadius: 'var(--radius-control)' }}
                  >
                    <div>
                      <span className="font-mono-num font-bold">{c.code}</span>
                      <span className="mx-2" style={{ color: 'var(--text-muted)' }}>·</span>
                      <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                        {formatDateTime(c.createdAt)}
                      </span>
                      {c.notes && <span className="ml-2">({c.notes})</span>}
                    </div>
                    <span className="font-mono-num font-semibold">
                      {c.totalChecked} revisados · {c.totalDiscrepancies} diferencias
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal Ajuste / Merma */}
      <Modal
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        labelledBy="kardex-adj-title"
        maxWidthClass="max-w-md"
        noPadding
      >
        <ModalHeader
          id="kardex-adj-title"
          title="Registrar ajuste o merma"
          subtitle="Actualiza el stock dejando trazabilidad en el Kardex."
          onClose={() => setAdjOpen(false)}
        />
        <form onSubmit={handleSaveAdjustment} noValidate className="flex flex-col flex-1 min-h-0">
          <ModalBody>
            <FormField label="Producto" required error={adjErrors.productId}>
              {(a11y) => (
                <SelectInput
                  {...a11y}
                  value={adjProductId}
                  onChange={(e) => {
                    setAdjProductId(e.target.value)
                    if (adjErrors.productId) setAdjErrors((p) => ({ ...p, productId: undefined }))
                  }}
                >
                  <option value="">Selecciona un producto...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku}) — Stock: {p.stock}
                    </option>
                  ))}
                </SelectInput>
              )}
            </FormField>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField label="Tipo de movimiento">
                {(a11y) => (
                  <SelectInput
                    {...a11y}
                    value={adjKind}
                    onChange={(e) => setAdjKind(e.target.value as typeof adjKind)}
                  >
                    <option value="SHRINKAGE">Merma / Rotura (-)</option>
                    <option value="OUT">Ajuste salida (-)</option>
                    <option value="IN">Ajuste ingreso (+)</option>
                  </SelectInput>
                )}
              </FormField>
              <FormField label="Cantidad" required error={adjErrors.qty}>
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={adjQty}
                    onChange={(e) => {
                      setAdjQty(e.target.value)
                      if (adjErrors.qty) setAdjErrors((p) => ({ ...p, qty: undefined }))
                    }}
                    className="font-mono-num"
                  />
                )}
              </FormField>
            </div>
            <FormField label="Motivo" required error={adjErrors.reason}>
              {(a11y) => (
                <TextInput
                  {...a11y}
                  value={adjReason}
                  onChange={(e) => {
                    setAdjReason(e.target.value)
                    if (adjErrors.reason) setAdjErrors((p) => ({ ...p, reason: undefined }))
                  }}
                  placeholder="Ej. Copa rota en limpieza, reposición manual..."
                />
              )}
            </FormField>
          </ModalBody>
          <ModalFooter>
            <Button type="button" variant="secondary" onClick={() => setAdjOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="accent">
              Registrar movimiento
            </Button>
          </ModalFooter>
        </form>
      </Modal>
    </div>
  )
}
