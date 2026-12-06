import { useMemo, useState, type FormEvent } from 'react'
import {
  BookmarkSimple,
  Plus,
  CurrencyDollar,
  CheckCircle,
  XCircle,
  Clock,
  Trash,
  Eye,
  Receipt,
} from '@phosphor-icons/react'
import {
  useBoutiqueStore,
  getEffectiveUnitPrice,
  type Layaway,
  type Sale,
  type SaleDocumentType,
  type SinglePaymentMethod,
} from '@/store/useBoutiqueStore'
import { Button } from '@/components/ui/Button'
import { FormField, SelectInput, TextInput } from '@/components/ui/FormField'
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable'
import { FilterToolbar } from '@/components/ui/FilterToolbar'
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/ui/Modal'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { PaymentBrandIcon } from '@/components/ui/PaymentBrandIcon'
import { SaleReceiptModal } from '@/components/SaleReceiptModal'
import { cn, formatCurrency, formatDateTime, PAYMENT_CHANNELS } from '@/lib/utils'

const SINGLE_METHODS: SinglePaymentMethod[] = ['YAPE', 'PLIN', 'CASH', 'CARD', 'TRANSFER']

function getDaysUntil(dateStr: string): number {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(`${dateStr}T00:00:00`)
  return Math.round((target.getTime() - today.getTime()) / 86400000)
}

export function LayawaysPage() {
  const {
    layaways,
    products,
    customers,
    createLayaway,
    addLayawayPayment,
    completeLayawayToSale,
    cancelLayaway,
    showToast,
  } = useBoutiqueStore()

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'DUE_SOON' | 'COMPLETED' | 'CANCELLED'>('ALL')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Modal Nuevo Separado
  const [createOpen, setCreateOpen] = useState(false)
  const [customerName, setCustomerName] = useState('')
  const [customerDocType, setCustomerDocType] = useState<'0' | '1' | '6'>('1')
  const [customerDocNumber, setCustomerDocNumber] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 7)
    return d.toISOString().slice(0, 10)
  })
  const [selectedProductId, setSelectedProductId] = useState('')
  const [itemQty, setItemQty] = useState('1')
  const [draftItems, setDraftItems] = useState<{ productId: string; qty: number }[]>([])
  const [initialDeposit, setInitialDeposit] = useState('')
  const [depositMethod, setDepositMethod] = useState<SinglePaymentMethod>('YAPE')
  const [depositReference, setDepositReference] = useState('')
  const [notes, setNotes] = useState('')
  const [createErrors, setCreateErrors] = useState<{
    dueDate?: string
    customerName?: string
    items?: string
    initialDeposit?: string
  }>({})

  // Modal Abono / Detalle
  const [detailTarget, setDetailTarget] = useState<Layaway | null>(null)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<SinglePaymentMethod>('YAPE')
  const [paymentRef, setPaymentRef] = useState('')
  const [paymentError, setPaymentError] = useState<string | undefined>()

  // Modal Liquidar a Venta
  const [settleTarget, setSettleTarget] = useState<Layaway | null>(null)
  const [settleDocType, setSettleDocType] = useState<SaleDocumentType>('BOLETA')
  const [settleMethod, setSettleMethod] = useState<SinglePaymentMethod>('CASH')
  const [settleRef, setSettleRef] = useState('')
  const [settling, setSettling] = useState(false)
  const [previewSale, setPreviewSale] = useState<Sale | null>(null)
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null)

  const activeLayaways = useMemo(() => layaways.filter((l) => l.status === 'ACTIVE'), [layaways])
  const pendingBalanceTotal = useMemo(
    () => activeLayaways.reduce((acc, l) => acc + l.balance, 0),
    [activeLayaways]
  )
  const paidActiveTotal = useMemo(
    () => activeLayaways.reduce((acc, l) => acc + l.paidAmount, 0),
    [activeLayaways]
  )
  const dueSoonCount = useMemo(
    () => activeLayaways.filter((l) => getDaysUntil(l.dueDate) <= 3).length,
    [activeLayaways]
  )

  const filtered = useMemo(() => {
    return layaways.filter((l) => {
      if (statusFilter === 'ACTIVE' && l.status !== 'ACTIVE') return false
      if (statusFilter === 'COMPLETED' && l.status !== 'COMPLETED') return false
      if (statusFilter === 'CANCELLED' && l.status !== 'CANCELLED') return false
      if (statusFilter === 'DUE_SOON' && (l.status !== 'ACTIVE' || getDaysUntil(l.dueDate) > 3)) {
        return false
      }
      const q = search.trim().toLowerCase()
      if (!q) return true
      return (
        l.code.toLowerCase().includes(q) ||
        l.customerName.toLowerCase().includes(q) ||
        (l.customerDocNumber || '').toLowerCase().includes(q) ||
        (l.customerPhone || '').toLowerCase().includes(q) ||
        l.items.some((i) => i.productName.toLowerCase().includes(q))
      )
    })
  }, [layaways, statusFilter, search])

  const draftTotal = useMemo(() => {
    return draftItems.reduce((acc, entry) => {
      const prod = products.find((p) => p.id === entry.productId)
      if (!prod) return acc
      return acc + getEffectiveUnitPrice(prod, entry.qty) * entry.qty
    }, 0)
  }, [draftItems, products])

  const handleSelectCustomer = (customerId: string) => {
    const c = customers.find((x) => x.id === customerId)
    if (!c) return
    setCustomerName(c.name)
    setCustomerDocType(c.docType)
    setCustomerDocNumber(c.docNumber)
    setCustomerPhone(c.phone || '')
  }

  const handleAddDraftItem = () => {
    if (!selectedProductId) return
    const qty = Math.max(1, parseInt(itemQty, 10) || 1)
    const prod = products.find((p) => p.id === selectedProductId)
    if (!prod) return
    const currentQty = draftItems.find((d) => d.productId === selectedProductId)?.qty || 0
    if (currentQty + qty > prod.stock) {
      showToast(`Stock máximo disponible para ${prod.name}: ${prod.stock}`, 'error')
      return
    }
    setDraftItems((prev) => {
      const exists = prev.find((d) => d.productId === selectedProductId)
      if (exists) {
        return prev.map((d) =>
          d.productId === selectedProductId ? { ...d, qty: d.qty + qty } : d
        )
      }
      return [...prev, { productId: selectedProductId, qty }]
    })
    setSelectedProductId('')
    setItemQty('1')
    setCreateErrors((prev) => ({ ...prev, items: undefined }))
  }

  const resetCreateForm = () => {
    setCustomerName('')
    setCustomerDocType('1')
    setCustomerDocNumber('')
    setCustomerPhone('')
    setDraftItems([])
    setInitialDeposit('')
    setDepositMethod('YAPE')
    setDepositReference('')
    setNotes('')
    setCreateErrors({})
  }

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault()
    const nextErrors: typeof createErrors = {}
    if (!dueDate) {
      nextErrors.dueDate = 'Selecciona una fecha límite de recojo.'
    }
    if (!customerName.trim()) {
      nextErrors.customerName = 'Ingresa el nombre del cliente.'
    }
    if (draftItems.length === 0) {
      nextErrors.items = 'Agrega al menos una pieza para separar.'
    }
    const depositVal = Number(initialDeposit) || 0
    if (depositVal < 0) {
      nextErrors.initialDeposit = 'El abono no puede ser negativo.'
    } else if (draftTotal > 0 && depositVal > draftTotal) {
      nextErrors.initialDeposit = 'El abono supera el total del separado.'
    }
    if (Object.keys(nextErrors).length > 0) {
      setCreateErrors(nextErrors)
      return
    }
    try {
      const created = createLayaway({
        customerName,
        customerDocType,
        customerDocNumber,
        customerPhone,
        items: draftItems,
        initialDeposit: depositVal,
        depositMethod,
        depositReference,
        dueDate,
        notes,
      })
      showToast(`Separado ${created.code} registrado`)
      resetCreateForm()
      setCreateOpen(false)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al registrar separado', 'error')
    }
  }

  const handleAddPayment = (e: FormEvent) => {
    e.preventDefault()
    if (!detailTarget) return
    const amount = Number(paymentAmount)
    if (!amount || amount <= 0) {
      setPaymentError('Ingresa un monto de abono válido.')
      return
    }
    if (amount > detailTarget.balance) {
      setPaymentError(`El monto supera el saldo pendiente (${formatCurrency(detailTarget.balance)}).`)
      return
    }
    try {
      addLayawayPayment(detailTarget.id, {
        amount,
        method: paymentMethod,
        reference: paymentRef.trim() || undefined,
      })
      showToast(`Abono de ${formatCurrency(amount)} registrado`)
      const updated = useBoutiqueStore.getState().layaways.find((l) => l.id === detailTarget.id) || null
      setDetailTarget(updated)
      setPaymentAmount('')
      setPaymentRef('')
      setPaymentError(undefined)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo registrar el abono', 'error')
    }
  }

  const handleSettleToSale = async (e: FormEvent) => {
    e.preventDefault()
    if (!settleTarget) return
    setSettling(true)
    try {
      const sale = await completeLayawayToSale({
        layawayId: settleTarget.id,
        documentType: settleDocType,
        finalPayment:
          settleTarget.balance > 0
            ? {
                amount: settleTarget.balance,
                method: settleMethod,
                reference: settleRef.trim() || undefined,
              }
            : undefined,
      })
      showToast(`Separado convertido a venta ${sale.fiscalSeriesNumber || sale.saleNumber}`)
      setSettleTarget(null)
      setPreviewSale(sale)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al convertir en venta', 'error')
    } finally {
      setSettling(false)
    }
  }

  const handleCancelLayaway = (lay: Layaway) => {
    cancelLayaway(lay.id, 'Cancelado desde gestión de separados')
    showToast(`Separado ${lay.code} anulado y stock liberado`, 'info')
  }

  const columns: DataTableColumn<Layaway>[] = [
    {
      key: 'code',
      header: 'Separado',
      sortable: true,
      sortValue: (l) => l.code,
      render: (l) => (
        <div>
          <span className="font-mono-num text-xs font-bold px-2 py-0.5 rounded-[4px] border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}>
            {l.code}
          </span>
          <p className="text-[11px] mt-1 font-mono-num" style={{ color: 'var(--text-muted)' }}>
            {formatDateTime(l.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Cliente',
      sortable: true,
      sortValue: (l) => l.customerName,
      render: (l) => (
        <div className="min-w-[150px]">
          <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            {l.customerName}
          </p>
          <p className="text-[11px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
            {l.customerDocNumber ? `Doc: ${l.customerDocNumber}` : 'Sin doc.'}
            {l.customerPhone ? ` · ${l.customerPhone}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'items',
      header: 'Piezas reservadas',
      render: (l) => (
        <div className="min-w-[180px]">
          <p className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
            {l.items.map((i) => `${i.qty}× ${i.productName}`).join(', ')}
          </p>
          {l.notes && (
            <p className="text-[11px] truncate max-w-[240px]" style={{ color: 'var(--text-muted)' }}>
              {l.notes}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'dueDate',
      header: 'Fecha límite',
      sortable: true,
      sortValue: (l) => l.dueDate,
      render: (l) => {
        const days = getDaysUntil(l.dueDate)
        const isOverdue = l.status === 'ACTIVE' && days < 0
        const isSoon = l.status === 'ACTIVE' && days >= 0 && days <= 3
        return (
          <div>
            <p className="text-xs font-mono-num font-semibold" style={{ color: 'var(--text-primary)' }}>
              {l.dueDate}
            </p>
            {l.status === 'ACTIVE' && (
              <span
                className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-[3px] mt-0.5"
                style={{
                  backgroundColor: isOverdue ? '#fef2f2' : isSoon ? '#fffbeb' : 'var(--bg-subtle)',
                  color: isOverdue ? '#dc2626' : isSoon ? '#b45309' : 'var(--text-muted)',
                }}
              >
                <Clock className="w-3 h-3" />
                {isOverdue
                  ? `Vencido (${Math.abs(days)}d)`
                  : days === 0
                    ? 'Vence hoy'
                    : `En ${days}d`}
              </span>
            )}
          </div>
        )
      },
    },
    {
      key: 'progress',
      header: 'Abonado / Total',
      align: 'right',
      sortable: true,
      sortValue: (l) => l.paidAmount,
      render: (l) => {
        const pct = l.total > 0 ? Math.min(100, Math.round((l.paidAmount / l.total) * 100)) : 0
        return (
          <div className="min-w-[130px] text-right">
            <p className="text-xs font-mono-num font-semibold" style={{ color: 'var(--text-primary)' }}>
              {formatCurrency(l.paidAmount)}{' '}
              <span style={{ color: 'var(--text-muted)' }}>/ {formatCurrency(l.total)}</span>
            </p>
            <div className="w-full h-1.5 rounded-full overflow-hidden mt-1" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <div
                className="h-full transition-all"
                style={{ width: `${pct}%`, backgroundColor: 'var(--brand-accent)' }}
              />
            </div>
          </div>
        )
      },
    },
    {
      key: 'balance',
      header: 'Saldo',
      align: 'right',
      sortable: true,
      sortValue: (l) => l.balance,
      render: (l) => (
        <span
          className="font-mono-num text-sm font-bold"
          style={{ color: l.balance > 0 && l.status === 'ACTIVE' ? 'var(--brand-accent)' : 'var(--text-muted)' }}
        >
          {formatCurrency(l.balance)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      render: (l) => {
        const map = {
          ACTIVE: { label: 'Activo', bg: 'var(--brand-accent-soft)', color: 'var(--brand-accent-text)' },
          COMPLETED: { label: 'Convertido', bg: '#ecfdf5', color: '#047857' },
          CANCELLED: { label: 'Anulado', bg: '#fef2f2', color: '#dc2626' },
        }[l.status]
        return (
          <div>
            <span
              className="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[11px] font-bold"
              style={{ backgroundColor: map.bg, color: map.color }}
            >
              {map.label}
            </span>
            {l.saleNumber && (
              <p className="text-[10px] font-mono-num mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {l.saleNumber}
              </p>
            )}
          </div>
        )
      },
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (l) => (
        <div className="inline-flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setDetailTarget(l)
              setPaymentAmount(l.balance > 0 ? String(l.balance) : '')
            }}
            aria-label={`Ver detalle y abonos de ${l.code}`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">{l.status === 'ACTIVE' ? 'Abonar' : 'Detalle'}</span>
          </Button>
          {l.status === 'ACTIVE' && (
            confirmCancelId === l.id ? (
              <div className="inline-flex items-center gap-1.5">
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    handleCancelLayaway(l)
                    setConfirmCancelId(null)
                  }}
                >
                  Anular
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setConfirmCancelId(null)}>
                  No
                </Button>
              </div>
            ) : (
              <>
                <Button
                  variant="accent"
                  size="sm"
                  onClick={() => {
                    setSettleTarget(l)
                    setSettleDocType(l.customerDocType === '6' ? 'FACTURA' : 'BOLETA')
                    setSettleMethod('YAPE')
                    setSettleRef('')
                  }}
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Cobrar</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setConfirmCancelId(l.id)}
                  aria-label={`Anular separado ${l.code}`}
                  title="Anular y liberar stock"
                  className="text-rose-600 hover:bg-rose-50"
                >
                  <XCircle className="w-4 h-4" />
                </Button>
              </>
            )
          )}
        </div>
      ),
    },
  ]

  const activeFiltersCount = (statusFilter !== 'ALL' ? 1 : 0) + (search.trim() ? 1 : 0)

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            Separados y Reservas
          </h1>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Apartado de piezas con abonos a cuenta, control de fechas límite y conversión a boleta o factura.
          </p>
        </div>
        <Button variant="accent" onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4" />
          <span>Nuevo separado</span>
        </Button>
      </div>

      {/* Metric Strip */}
      <div className="metric-strip metric-strip-grid grid grid-cols-2 lg:grid-cols-4">
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Separados activos
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
            {activeLayaways.length}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Saldo por cobrar
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1" style={{ color: 'var(--brand-accent)' }}>
            {formatCurrency(pendingBalanceTotal)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Abonado en reservas
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
            {formatCurrency(paidActiveTotal)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Por vencer / vencidos
          </p>
          <p
            className="font-mono-num text-2xl font-bold mt-1"
            style={{ color: dueSoonCount > 0 ? '#b45309' : 'var(--text-primary)' }}
          >
            {dueSoonCount}
          </p>
        </div>
      </div>

      <FilterToolbar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val)
          setPage(1)
        }}
        searchPlaceholder="Buscar por código, cliente, DNI o pieza..."
        activeFiltersCount={activeFiltersCount}
        onResetFilters={() => {
          setStatusFilter('ALL')
          setSearch('')
          setPage(1)
        }}
        resultsSummary={`${filtered.length} ${filtered.length === 1 ? 'separado' : 'separados'}`}
      >
        <SegmentedControl
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val)
            setPage(1)
          }}
          variant="accent"
          ariaLabel="Filtrar separados por estado"
          options={[
            { value: 'ALL', label: 'Todos' },
            { value: 'ACTIVE', label: 'Activos' },
            { value: 'DUE_SOON', label: 'Por vencer (≤3d)' },
            { value: 'COMPLETED', label: 'Convertidos' },
            { value: 'CANCELLED', label: 'Anulados' },
          ]}
        />
      </FilterToolbar>

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(l) => l.id}
        mobileCardRender={(l) => {
          const pct = l.total > 0 ? Math.min(100, Math.round((l.paidAmount / l.total) * 100)) : 0
          const statusMap = {
            ACTIVE: { label: 'Activo', bg: 'var(--brand-accent-soft)', color: 'var(--brand-accent-text)' },
            COMPLETED: { label: 'Convertido', bg: '#ecfdf5', color: '#047857' },
            CANCELLED: { label: 'Anulado', bg: '#fef2f2', color: '#dc2626' },
          }[l.status]
          return (
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono-num text-xs font-bold truncate">{l.code}</p>
                  <p className="text-xs font-semibold truncate">{l.customerName}</p>
                </div>
                <span
                  className="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[11px] font-bold shrink-0"
                  style={{ backgroundColor: statusMap.bg, color: statusMap.color }}
                >
                  {statusMap.label}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <span style={{ color: 'var(--text-muted)' }}>
                  Abonado {formatCurrency(l.paidAmount)} / {formatCurrency(l.total)} ({pct}%)
                </span>
                <span
                  className="font-mono-num font-bold shrink-0"
                  style={{ color: l.balance > 0 && l.status === 'ACTIVE' ? 'var(--brand-accent)' : 'var(--text-muted)' }}
                >
                  Saldo: {formatCurrency(l.balance)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className="text-[11px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                  Límite: {l.dueDate}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setDetailTarget(l)
                    setPaymentAmount(l.balance > 0 ? String(l.balance) : '')
                  }}
                >
                  Ver detalle
                </Button>
              </div>
            </div>
          )
        }}
        pagination={{
          page,
          pageSize,
          onPageChange: setPage,
          onPageSizeChange: setPageSize,
        }}
        emptyTitle="No hay separados registrados"
        emptyDescription="Crea un nuevo separado para apartar piezas con abono inicial y descontarlas del stock disponible."
      />

      {/* Modal Nuevo Separado */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        labelledBy="layaway-create-title"
        maxWidthClass="max-w-2xl"
        noPadding
      >
        <ModalHeader
          id="layaway-create-title"
          title="Nuevo separado / reserva"
          subtitle="Descuenta el stock de mostrador y registra el abono inicial del cliente."
          onClose={() => setCreateOpen(false)}
        />
        <form onSubmit={handleCreateSubmit} noValidate className="flex flex-col flex-1 min-h-0">
          <ModalBody>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField label="Cliente registrado" optional>
                {(a11y) => (
                  <SelectInput
                    {...a11y}
                    value=""
                    onChange={(e) => {
                      handleSelectCustomer(e.target.value)
                      setCreateErrors((prev) => ({ ...prev, customerName: undefined }))
                    }}
                  >
                    <option value="">Seleccionar de clientes...</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.docNumber ? `(${c.docNumber})` : ''}
                      </option>
                    ))}
                  </SelectInput>
                )}
              </FormField>
              <FormField label="Fecha límite de recojo" required error={createErrors.dueDate}>
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    type="date"
                    value={dueDate}
                    onChange={(e) => {
                      setDueDate(e.target.value)
                      if (createErrors.dueDate) setCreateErrors((prev) => ({ ...prev, dueDate: undefined }))
                    }}
                  />
                )}
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <FormField label="Nombre del cliente" required error={createErrors.customerName}>
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value)
                      if (createErrors.customerName) setCreateErrors((prev) => ({ ...prev, customerName: undefined }))
                    }}
                    placeholder="Ej. María Rojas"
                  />
                )}
              </FormField>
              <FormField label="DNI / RUC" optional>
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    value={customerDocNumber}
                    onChange={(e) => setCustomerDocNumber(e.target.value)}
                    placeholder="8 u 11 dígitos"
                    className="font-mono-num"
                  />
                )}
              </FormField>
              <FormField label="Teléfono / WhatsApp" optional>
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    type="tel"
                    inputMode="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="999 000 000"
                    className="font-mono-num"
                  />
                )}
              </FormField>
            </div>

            {/* Agregar piezas */}
            <div
              className="p-3.5 border space-y-3"
              style={{
                borderColor: createErrors.items ? '#dc2626' : 'var(--border-subtle)',
                backgroundColor: 'var(--bg-subtle)',
                borderRadius: 'var(--radius-panel)',
              }}
            >
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                Piezas a separar
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_6.5rem_auto] gap-2.5 items-end">
                <FormField label="Producto">
                  {(a11y) => (
                    <SelectInput
                      {...a11y}
                      compact
                      value={selectedProductId}
                      onChange={(e) => setSelectedProductId(e.target.value)}
                    >
                      <option value="">Selecciona un producto con stock...</option>
                      {products
                        .filter((p) => p.active && p.stock > 0)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.sku}) — Stock: {p.stock} · {formatCurrency(getEffectiveUnitPrice(p, 1))}
                          </option>
                        ))}
                    </SelectInput>
                  )}
                </FormField>
                <FormField label="Cantidad">
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      compact
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={itemQty}
                      onChange={(e) => setItemQty(e.target.value)}
                      className="font-mono-num text-center"
                    />
                  )}
                </FormField>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleAddDraftItem}
                >
                  <Plus className="w-4 h-4" />
                  <span>Agregar</span>
                </Button>
              </div>

              {draftItems.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {draftItems.map((entry) => {
                    const prod = products.find((p) => p.id === entry.productId)
                    if (!prod) return null
                    const price = getEffectiveUnitPrice(prod, entry.qty)
                    return (
                      <div
                        key={entry.productId}
                        className="flex items-center justify-between gap-2 px-3 py-2 border text-xs"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          borderRadius: 'var(--radius-control)',
                        }}
                      >
                        <span className="font-medium truncate">
                          <strong className="font-mono-num">{entry.qty}×</strong> {prod.name}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono-num font-bold" style={{ color: 'var(--brand-accent)' }}>
                            {formatCurrency(price * entry.qty)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftItems((prev) => prev.filter((x) => x.productId !== entry.productId))
                            }
                            aria-label={`Quitar ${prod.name}`}
                            className="w-7 h-7 flex items-center justify-center rounded-[var(--radius-tag)] text-rose-600 hover:bg-rose-50 cursor-pointer touch-manipulation"
                          >
                            <Trash className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                  <div className="flex justify-between pt-2 border-t text-sm font-bold" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span>Total del separado</span>
                    <span className="font-mono-num" style={{ color: 'var(--brand-accent)' }}>
                      {formatCurrency(draftTotal)}
                    </span>
                  </div>
                </div>
              )}
              {createErrors.items && (
                <p role="alert" className="text-[11px] font-medium text-red-700">
                  {createErrors.items}
                </p>
              )}
            </div>

            {/* Abono inicial */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <FormField label="Abono inicial" optional error={createErrors.initialDeposit}>
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    type="number"
                    inputMode="decimal"
                    step="0.10"
                    min="0"
                    max={draftTotal || undefined}
                    value={initialDeposit}
                    onChange={(e) => {
                      setInitialDeposit(e.target.value)
                      if (createErrors.initialDeposit) setCreateErrors((prev) => ({ ...prev, initialDeposit: undefined }))
                    }}
                    placeholder="0.00"
                    leftAddon="S/"
                    className="font-mono-num"
                  />
                )}
              </FormField>
              <FormField label="Medio de pago">
                {(a11y) => (
                  <SelectInput
                    {...a11y}
                    value={depositMethod}
                    onChange={(e) => setDepositMethod(e.target.value as SinglePaymentMethod)}
                  >
                    {SINGLE_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {PAYMENT_CHANNELS[m].label}
                      </option>
                    ))}
                  </SelectInput>
                )}
              </FormField>
              <FormField label="N.º Operación" optional>
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    value={depositReference}
                    onChange={(e) => setDepositReference(e.target.value)}
                    placeholder="Opcional"
                    className="font-mono-num"
                  />
                )}
              </FormField>
            </div>

            <FormField label="Notas" optional>
              {(a11y) => (
                <TextInput
                  {...a11y}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej. Empaque para regalo, recogerá el sábado..."
                />
              )}
            </FormField>
          </ModalBody>

          <ModalFooter>
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="accent">
              <BookmarkSimple className="w-4 h-4" />
              <span>Guardar separado</span>
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* Modal Detalle y Abonos */}
      <Modal
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        labelledBy="layaway-detail-title"
        maxWidthClass="max-w-lg"
        noPadding
      >
        {detailTarget && (
          <>
            <ModalHeader
              id="layaway-detail-title"
              title={`Separado ${detailTarget.code}`}
              subtitle={`${detailTarget.customerName} · Límite ${detailTarget.dueDate}`}
              onClose={() => setDetailTarget(null)}
            />
            <ModalBody>
              <div
                className="grid grid-cols-3 gap-2 p-3 border"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-subtle)',
                  borderRadius: 'var(--radius-panel)',
                }}
              >
                <div>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Total</p>
                  <p className="font-mono-num text-sm font-bold">{formatCurrency(detailTarget.total)}</p>
                </div>
                <div>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Abonado</p>
                  <p className="font-mono-num text-sm font-bold text-emerald-700">{formatCurrency(detailTarget.paidAmount)}</p>
                </div>
                <div>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Saldo</p>
                  <p className="font-mono-num text-sm font-bold" style={{ color: 'var(--brand-accent)' }}>
                    {formatCurrency(detailTarget.balance)}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>
                  Historial de abonos ({detailTarget.payments.length})
                </p>
                {detailTarget.payments.length === 0 ? (
                  <p className="text-xs py-2" style={{ color: 'var(--text-muted)' }}>Sin abonos registrados aún.</p>
                ) : (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {detailTarget.payments.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between px-3 py-2 border text-xs"
                        style={{ borderColor: 'var(--border-subtle)', borderRadius: 'var(--radius-control)' }}
                      >
                        <div className="flex items-center gap-2">
                          <PaymentBrandIcon method={p.method} size="sm" />
                          <div>
                            <p className="font-semibold">{PAYMENT_CHANNELS[p.method].label}</p>
                            <p className="text-[10px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                              {formatDateTime(p.createdAt)} {p.reference ? `· ${p.reference}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono-num font-bold">{formatCurrency(p.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {detailTarget.status === 'ACTIVE' && detailTarget.balance > 0 && (
                <form onSubmit={handleAddPayment} noValidate className="pt-3 border-t space-y-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                    Registrar nuevo abono
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <FormField label="Monto" required error={paymentError}>
                      {(a11y) => (
                        <TextInput
                          {...a11y}
                          type="number"
                          inputMode="decimal"
                          step="0.10"
                          min="0.10"
                          max={detailTarget.balance}
                          value={paymentAmount}
                          onChange={(e) => {
                            setPaymentAmount(e.target.value)
                            if (paymentError) setPaymentError(undefined)
                          }}
                          leftAddon="S/"
                          placeholder="0.00"
                          className="font-mono-num"
                        />
                      )}
                    </FormField>
                    <FormField label="Medio">
                      {(a11y) => (
                        <SelectInput
                          {...a11y}
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value as SinglePaymentMethod)}
                        >
                          {SINGLE_METHODS.map((m) => (
                            <option key={m} value={m}>
                              {PAYMENT_CHANNELS[m].label}
                            </option>
                          ))}
                        </SelectInput>
                      )}
                    </FormField>
                    <FormField label="Referencia" optional>
                      {(a11y) => (
                        <TextInput
                          {...a11y}
                          value={paymentRef}
                          onChange={(e) => setPaymentRef(e.target.value)}
                          placeholder="N° Op."
                        />
                      )}
                    </FormField>
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <Button type="submit" variant="primary">
                      <CurrencyDollar className="w-4 h-4" />
                      <span>Registrar abono</span>
                    </Button>
                  </div>
                </form>
              )}
            </ModalBody>
          </>
        )}
      </Modal>

      {/* Modal Convertir a Venta */}
      <Modal
        open={Boolean(settleTarget)}
        onClose={() => setSettleTarget(null)}
        labelledBy="layaway-settle-title"
        maxWidthClass="max-w-md"
        noPadding
      >
        {settleTarget && (
          <>
            <ModalHeader
              id="layaway-settle-title"
              title={`Liquidar separado ${settleTarget.code}`}
              subtitle="Completa el saldo pendiente (si existe) y emite el comprobante final."
              onClose={() => setSettleTarget(null)}
            />
            <form onSubmit={handleSettleToSale} noValidate className="flex flex-col flex-1 min-h-0">
              <ModalBody>
                <div
                  className="p-3 border space-y-1.5"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-subtle)',
                    borderRadius: 'var(--radius-panel)',
                  }}
                >
                  <div className="flex justify-between text-xs">
                    <span>Total separado:</span>
                    <span className="font-mono-num font-semibold">{formatCurrency(settleTarget.total)}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span>Ya abonado:</span>
                    <span className="font-mono-num font-semibold">{formatCurrency(settleTarget.paidAmount)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold pt-1.5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span>Saldo a cobrar ahora:</span>
                    <span className="font-mono-num" style={{ color: 'var(--brand-accent)' }}>
                      {formatCurrency(settleTarget.balance)}
                    </span>
                  </div>
                </div>

                {settleTarget.balance > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <FormField label="Pago del saldo">
                      {(a11y) => (
                        <SelectInput
                          {...a11y}
                          value={settleMethod}
                          onChange={(e) => setSettleMethod(e.target.value as SinglePaymentMethod)}
                        >
                          {SINGLE_METHODS.map((m) => (
                            <option key={m} value={m}>
                              {PAYMENT_CHANNELS[m].label}
                            </option>
                          ))}
                        </SelectInput>
                      )}
                    </FormField>
                    <FormField label="N.º Operación" optional>
                      {(a11y) => (
                        <TextInput
                          {...a11y}
                          value={settleRef}
                          onChange={(e) => setSettleRef(e.target.value)}
                          placeholder="Opcional"
                        />
                      )}
                    </FormField>
                  </div>
                )}

                <FormField label="Comprobante a emitir">
                  {(a11y) => (
                    <SelectInput
                      {...a11y}
                      value={settleDocType}
                      onChange={(e) => setSettleDocType(e.target.value as SaleDocumentType)}
                    >
                      <option value="INTERNAL">Nota interna (NV)</option>
                      <option value="BOLETA">Boleta electrónica</option>
                      <option value="FACTURA">Factura electrónica</option>
                    </SelectInput>
                  )}
                </FormField>
              </ModalBody>

              <ModalFooter>
                <Button type="button" variant="secondary" onClick={() => setSettleTarget(null)}>
                  Cancelar
                </Button>
                <Button type="submit" variant="accent" loading={settling}>
                  <CheckCircle className="w-4 h-4" />
                  <span>{settling ? 'Emitiendo...' : 'Convertir a venta'}</span>
                </Button>
              </ModalFooter>
            </form>
          </>
        )}
      </Modal>

      <SaleReceiptModal sale={previewSale} onClose={() => setPreviewSale(null)} />
    </div>
  )
}
