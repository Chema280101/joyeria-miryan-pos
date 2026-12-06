import { useMemo, useState, type FormEvent } from 'react'
import {
  Truck,
  Plus,
  Buildings,
  PencilSimple,
  Trash,
  Eye,
  Package,
  X,
} from '@phosphor-icons/react'
import {
  useBoutiqueStore,
  type PurchaseOrder,
  type SinglePaymentMethod,
  type Supplier,
} from '@/store/useBoutiqueStore'
import { Button } from '@/components/ui/Button'
import { FormField, SelectInput, TextInput } from '@/components/ui/FormField'
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable'
import { FilterToolbar } from '@/components/ui/FilterToolbar'
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/ui/Modal'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { formatCurrency, formatDateTime, PAYMENT_CHANNELS } from '@/lib/utils'

const SINGLE_METHODS: SinglePaymentMethod[] = ['TRANSFER', 'CASH', 'YAPE', 'PLIN', 'CARD']

export function SuppliersPage() {
  const {
    suppliers,
    purchaseOrders,
    products,
    addSupplier,
    updateSupplier,
    deleteSupplier,
    recordPurchase,
    showToast,
  } = useBoutiqueStore()

  const [tab, setTab] = useState<'PURCHASES' | 'SUPPLIERS'>('PURCHASES')
  const [search, setSearch] = useState('')
  const [payFilter, setPayFilter] = useState<'ALL' | 'PAID' | 'PENDING'>('ALL')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Modal Proveedor
  const [supModalOpen, setSupModalOpen] = useState(false)
  const [editingSup, setEditingSup] = useState<Supplier | null>(null)
  const [supName, setSupName] = useState('')
  const [supRuc, setSupRuc] = useState('')
  const [supContact, setSupContact] = useState('')
  const [supPhone, setSupPhone] = useState('')
  const [supEmail, setSupEmail] = useState('')
  const [supCategory, setSupCategory] = useState('')
  const [supNotes, setSupNotes] = useState('')

  // Modal Compra / Ingreso
  const [poModalOpen, setPoModalOpen] = useState(false)
  const [poSupplierId, setPoSupplierId] = useState('')
  const [poDocType, setPoDocType] = useState<'FACTURA' | 'BOLETA' | 'GUIA' | 'RECIBO'>('FACTURA')
  const [poDocNumber, setPoDocNumber] = useState('')
  const [poPayStatus, setPoPayStatus] = useState<'PAID' | 'PENDING'>('PAID')
  const [poPayMethod, setPoPayMethod] = useState<SinglePaymentMethod>('TRANSFER')
  const [poNotes, setPoNotes] = useState('')
  const [selectedProdId, setSelectedProdId] = useState('')
  const [lineQty, setLineQty] = useState('10')
  const [lineCost, setLineCost] = useState('')
  const [draftLines, setDraftLines] = useState<{ productId: string; qty: number; unitCost: number }[]>([])

  // Modal Detalle compra
  const [detailPo, setDetailPo] = useState<PurchaseOrder | null>(null)
  const [supErrors, setSupErrors] = useState<{ name?: string; ruc?: string; email?: string }>({})
  const [poErrors, setPoErrors] = useState<{ supplierId?: string; items?: string }>({})
  const [confirmDeleteSupId, setConfirmDeleteSupId] = useState<string | null>(null)

  const totalInvested = useMemo(
    () => purchaseOrders.reduce((acc, p) => acc + p.total, 0),
    [purchaseOrders]
  )
  const pendingPayables = useMemo(
    () => purchaseOrders.filter((p) => p.paymentStatus === 'PENDING').reduce((acc, p) => acc + p.total, 0),
    [purchaseOrders]
  )

  const filteredPurchases = useMemo(() => {
    return purchaseOrders.filter((po) => {
      if (payFilter !== 'ALL' && po.paymentStatus !== payFilter) return false
      const q = search.trim().toLowerCase()
      if (!q) return true
      return (
        po.purchaseNumber.toLowerCase().includes(q) ||
        po.documentNumber.toLowerCase().includes(q) ||
        po.supplierName.toLowerCase().includes(q) ||
        po.items.some((i) => i.productName.toLowerCase().includes(q))
      )
    })
  }, [purchaseOrders, payFilter, search])

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return suppliers
    return suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.ruc || '').toLowerCase().includes(q) ||
        (s.contactName || '').toLowerCase().includes(q) ||
        (s.category || '').toLowerCase().includes(q)
    )
  }, [suppliers, search])

  const openNewSupplier = () => {
    setEditingSup(null)
    setSupName('')
    setSupRuc('')
    setSupContact('')
    setSupPhone('')
    setSupEmail('')
    setSupCategory('')
    setSupNotes('')
    setSupErrors({})
    setSupModalOpen(true)
  }

  const openEditSupplier = (s: Supplier) => {
    setEditingSup(s)
    setSupName(s.name)
    setSupRuc(s.ruc || '')
    setSupContact(s.contactName || '')
    setSupPhone(s.phone || '')
    setSupEmail(s.email || '')
    setSupCategory(s.category || '')
    setSupNotes(s.notes || '')
    setSupErrors({})
    setSupModalOpen(true)
  }

  const handleSaveSupplier = (e: FormEvent) => {
    e.preventDefault()
    const nextErrors: typeof supErrors = {}
    if (!supName.trim()) {
      nextErrors.name = 'Ingresa el nombre o razón social del proveedor.'
    }
    const cleanRuc = supRuc.trim()
    if (cleanRuc && !/^\d{11}$/.test(cleanRuc)) {
      nextErrors.ruc = 'El RUC debe tener 11 dígitos numéricos.'
    }
    const cleanEmail = supEmail.trim()
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      nextErrors.email = 'Ingresa un correo electrónico válido.'
    }
    if (Object.keys(nextErrors).length > 0) {
      setSupErrors(nextErrors)
      return
    }
    if (editingSup) {
      updateSupplier(editingSup.id, {
        name: supName.trim(),
        ruc: supRuc.trim(),
        contactName: supContact.trim(),
        phone: supPhone.trim(),
        email: supEmail.trim(),
        category: supCategory.trim(),
        notes: supNotes.trim(),
      })
      showToast('Proveedor actualizado')
    } else {
      addSupplier({
        name: supName.trim(),
        ruc: supRuc.trim(),
        contactName: supContact.trim(),
        phone: supPhone.trim(),
        email: supEmail.trim(),
        category: supCategory.trim(),
        notes: supNotes.trim(),
      })
      showToast('Proveedor registrado')
    }
    setSupModalOpen(false)
  }

  const handleSelectProd = (id: string) => {
    setSelectedProdId(id)
    const prod = products.find((p) => p.id === id)
    if (prod) setLineCost(String(prod.cost || 0))
  }

  const handleAddPoLine = () => {
    if (!selectedProdId) return
    const qty = Math.max(1, parseInt(lineQty, 10) || 1)
    const unitCost = Math.max(0, Number(lineCost) || 0)
    setDraftLines((prev) => {
      const idx = prev.findIndex((x) => x.productId === selectedProdId)
      if (idx >= 0) {
        return prev.map((x, i) => (i === idx ? { ...x, qty: x.qty + qty, unitCost } : x))
      }
      return [...prev, { productId: selectedProdId, qty, unitCost }]
    })
    setSelectedProdId('')
    setLineQty('10')
    setLineCost('')
    setPoErrors((prev) => ({ ...prev, items: undefined }))
  }

  const draftPoTotal = useMemo(
    () => draftLines.reduce((acc, l) => acc + l.qty * l.unitCost, 0),
    [draftLines]
  )

  const handleSavePurchase = (e: FormEvent) => {
    e.preventDefault()
    const nextErrors: typeof poErrors = {}
    if (!poSupplierId) {
      nextErrors.supplierId = 'Selecciona un proveedor.'
    }
    if (draftLines.length === 0) {
      nextErrors.items = 'Agrega al menos un producto al ingreso.'
    }
    if (Object.keys(nextErrors).length > 0) {
      setPoErrors(nextErrors)
      return
    }
    try {
      const po = recordPurchase({
        supplierId: poSupplierId,
        documentType: poDocType,
        documentNumber: poDocNumber,
        items: draftLines,
        paymentStatus: poPayStatus,
        paymentMethod: poPayStatus === 'PAID' ? poPayMethod : undefined,
        notes: poNotes,
      })
      showToast(`Ingreso ${po.purchaseNumber} registrado y stock actualizado`)
      setPoModalOpen(false)
      setDraftLines([])
      setPoDocNumber('')
      setPoNotes('')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al registrar compra', 'error')
    }
  }

  const purchaseColumns: DataTableColumn<PurchaseOrder>[] = [
    {
      key: 'purchaseNumber',
      header: 'Orden / Fecha',
      sortable: true,
      sortValue: (po) => po.createdAt,
      render: (po) => (
        <div>
          <span className="font-mono-num text-xs font-bold px-2 py-0.5 rounded-[4px] border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}>
            {po.purchaseNumber}
          </span>
          <p className="text-[11px] mt-1 font-mono-num" style={{ color: 'var(--text-muted)' }}>
            {formatDateTime(po.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: 'document',
      header: 'Comprobante',
      render: (po) => (
        <div>
          <p className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
            {po.documentType}
          </p>
          <p className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
            {po.documentNumber}
          </p>
        </div>
      ),
    },
    {
      key: 'supplier',
      header: 'Proveedor',
      sortable: true,
      sortValue: (po) => po.supplierName,
      render: (po) => (
        <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
          {po.supplierName}
        </span>
      ),
    },
    {
      key: 'items',
      header: 'Mercadería ingresada',
      render: (po) => (
        <p className="text-xs max-w-[260px] truncate" style={{ color: 'var(--text-secondary)' }}>
          {po.items.map((i) => `${i.qty}× ${i.productName}`).join(', ')}
        </p>
      ),
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      sortable: true,
      sortValue: (po) => po.total,
      render: (po) => (
        <span className="font-mono-num text-sm font-bold" style={{ color: 'var(--brand-accent)' }}>
          {formatCurrency(po.total)}
        </span>
      ),
    },
    {
      key: 'paymentStatus',
      header: 'Pago',
      render: (po) => (
        <span
          className="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[11px] font-bold"
          style={{
            backgroundColor: po.paymentStatus === 'PAID' ? '#ecfdf5' : '#fffbeb',
            color: po.paymentStatus === 'PAID' ? '#047857' : '#b45309',
          }}
        >
          {po.paymentStatus === 'PAID' ? 'Pagado' : 'Por pagar'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Detalle',
      align: 'right',
      render: (po) => (
        <Button variant="secondary" size="sm" onClick={() => setDetailPo(po)} aria-label={`Ver ${po.purchaseNumber}`}>
          <Eye className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Ver</span>
        </Button>
      ),
    },
  ]

  const supplierColumns: DataTableColumn<Supplier>[] = [
    {
      key: 'name',
      header: 'Proveedor',
      sortable: true,
      sortValue: (s) => s.name,
      render: (s) => (
        <div>
          <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            {s.name}
          </p>
          {s.ruc && (
            <p className="text-[11px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
              RUC: {s.ruc}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Rubro',
      render: (s) => (
        <span className="text-xs px-2 py-0.5 rounded-[4px] border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}>
          {s.category || 'General'}
        </span>
      ),
    },
    {
      key: 'contact',
      header: 'Contacto',
      render: (s) => (
        <div className="text-xs">
          <p style={{ color: 'var(--text-primary)' }}>{s.contactName || '—'}</p>
          <p className="font-mono-num" style={{ color: 'var(--text-muted)' }}>{s.phone || ''}</p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (s) =>
        confirmDeleteSupId === s.id ? (
          <div className="inline-flex items-center gap-1.5">
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                deleteSupplier(s.id)
                setConfirmDeleteSupId(null)
                showToast('Proveedor eliminado', 'info')
              }}
            >
              Eliminar
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setConfirmDeleteSupId(null)}>
              No
            </Button>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5">
            <Button variant="secondary" size="icon" onClick={() => openEditSupplier(s)} aria-label={`Editar ${s.name}`}>
              <PencilSimple className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setConfirmDeleteSupId(s.id)}
              aria-label={`Eliminar ${s.name}`}
              className="text-rose-600 hover:bg-rose-50"
            >
              <Trash className="w-3.5 h-3.5" />
            </Button>
          </div>
        ),
    },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            Proveedores y Compras
          </h1>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Registra ingresos de mercadería con factura o guía, actualiza costos de compra y alimenta el stock.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={openNewSupplier}>
            <Buildings className="w-4 h-4" />
            <span>Nuevo proveedor</span>
          </Button>
          <Button
            variant="accent"
            onClick={() => {
              setPoSupplierId(suppliers[0]?.id || '')
              setPoModalOpen(true)
            }}
          >
            <Plus className="w-4 h-4" />
            <span>Registrar compra</span>
          </Button>
        </div>
      </div>

      {/* Metric Strip */}
      <div className="metric-strip grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-subtle)]">
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Proveedores activos
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
            {suppliers.length}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Ingresos registrados
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
            {purchaseOrders.length}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Total invertido
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1" style={{ color: 'var(--brand-accent)' }}>
            {formatCurrency(totalInvested)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Por pagar
          </p>
          <p
            className="font-mono-num text-2xl font-bold mt-1"
            style={{ color: pendingPayables > 0 ? '#b45309' : 'var(--text-primary)' }}
          >
            {formatCurrency(pendingPayables)}
          </p>
        </div>
      </div>

      <FilterToolbar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val)
          setPage(1)
        }}
        searchPlaceholder={
          tab === 'PURCHASES'
            ? 'Buscar por N° orden, factura, proveedor o producto...'
            : 'Buscar proveedor por nombre, RUC o rubro...'
        }
        topRow={
          <SegmentedControl
            value={tab}
            onChange={(val) => {
              setTab(val)
              setPage(1)
            }}
            variant="accent"
            ariaLabel="Vista de proveedores y compras"
            options={[
              { value: 'PURCHASES', label: 'Compras e ingresos', count: purchaseOrders.length },
              { value: 'SUPPLIERS', label: 'Directorio de proveedores', count: suppliers.length },
            ]}
          />
        }
      >
        {tab === 'PURCHASES' && (
          <SegmentedControl
            value={payFilter}
            onChange={(val) => {
              setPayFilter(val)
              setPage(1)
            }}
            ariaLabel="Filtrar compras por estado de pago"
            options={[
              { value: 'ALL', label: 'Todos' },
              { value: 'PAID', label: 'Pagados' },
              { value: 'PENDING', label: 'Por pagar' },
            ]}
          />
        )}
      </FilterToolbar>

      {tab === 'PURCHASES' ? (
        <DataTable
          data={filteredPurchases}
          columns={purchaseColumns}
          keyExtractor={(po) => po.id}
          pagination={{ page, pageSize, onPageChange: setPage, onPageSizeChange: setPageSize }}
          emptyTitle="Sin ingresos de mercadería"
          emptyDescription="Registra una compra con factura o guía para aumentar el stock y actualizar costos."
        />
      ) : (
        <DataTable
          data={filteredSuppliers}
          columns={supplierColumns}
          keyExtractor={(s) => s.id}
          pagination={{ page, pageSize, onPageChange: setPage, onPageSizeChange: setPageSize }}
          emptyTitle="Sin proveedores registrados"
          emptyDescription="Agrega tus importadores, talleres de joyería o distribuidores de vajilla."
        />
      )}

      {/* Modal Proveedor */}
      <Modal
        open={supModalOpen}
        onClose={() => setSupModalOpen(false)}
        labelledBy="sup-modal-title"
        maxWidthClass="max-w-lg"
        noPadding
      >
        <ModalHeader
          id="sup-modal-title"
          title={editingSup ? 'Editar proveedor' : 'Nuevo proveedor'}
          onClose={() => setSupModalOpen(false)}
        />
        <form onSubmit={handleSaveSupplier} noValidate className="flex flex-col flex-1 min-h-0">
          <ModalBody>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField label="Razón social / Nombre" required error={supErrors.name}>
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    value={supName}
                    onChange={(e) => {
                      setSupName(e.target.value)
                      if (supErrors.name) setSupErrors((p) => ({ ...p, name: undefined }))
                    }}
                  />
                )}
              </FormField>
              <FormField label="RUC" optional error={supErrors.ruc}>
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    inputMode="numeric"
                    maxLength={11}
                    value={supRuc}
                    onChange={(e) => {
                      setSupRuc(e.target.value.replace(/\D/g, ''))
                      if (supErrors.ruc) setSupErrors((p) => ({ ...p, ruc: undefined }))
                    }}
                    placeholder="20..."
                    className="font-mono-num"
                  />
                )}
              </FormField>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <FormField label="Contacto" optional>
                {(a11y) => <TextInput {...a11y} value={supContact} onChange={(e) => setSupContact(e.target.value)} />}
              </FormField>
              <FormField label="Teléfono" optional>
                {(a11y) => <TextInput {...a11y} type="tel" inputMode="tel" value={supPhone} onChange={(e) => setSupPhone(e.target.value)} className="font-mono-num" />}
              </FormField>
              <FormField label="Rubro" optional>
                {(a11y) => <TextInput {...a11y} value={supCategory} onChange={(e) => setSupCategory(e.target.value)} placeholder="Ej. Acero / Vajilla" />}
              </FormField>
            </div>
            <FormField label="Correo electrónico" optional error={supErrors.email}>
              {(a11y) => (
                <TextInput
                  {...a11y}
                  type="email"
                  value={supEmail}
                  onChange={(e) => {
                    setSupEmail(e.target.value)
                    if (supErrors.email) setSupErrors((p) => ({ ...p, email: undefined }))
                  }}
                />
              )}
            </FormField>
            <FormField label="Notas" optional>
              {(a11y) => <TextInput {...a11y} value={supNotes} onChange={(e) => setSupNotes(e.target.value)} />}
            </FormField>
          </ModalBody>
          <ModalFooter>
            <Button type="button" variant="secondary" onClick={() => setSupModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="accent">
              Guardar proveedor
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* Modal Registrar Compra */}
      <Modal
        open={poModalOpen}
        onClose={() => setPoModalOpen(false)}
        labelledBy="po-modal-title"
        maxWidthClass="max-w-2xl"
        noPadding
      >
        <ModalHeader
          id="po-modal-title"
          title="Registrar ingreso de mercadería"
          subtitle="Aumenta el stock de los productos y actualiza su costo unitario de compra."
          onClose={() => setPoModalOpen(false)}
        />
        <form onSubmit={handleSavePurchase} noValidate className="flex flex-col flex-1 min-h-0">
          <ModalBody>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <FormField label="Proveedor" required error={poErrors.supplierId}>
                {(a11y) => (
                  <SelectInput
                    {...a11y}
                    value={poSupplierId}
                    onChange={(e) => {
                      setPoSupplierId(e.target.value)
                      if (poErrors.supplierId) setPoErrors((p) => ({ ...p, supplierId: undefined }))
                    }}
                  >
                    <option value="">Selecciona proveedor...</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </SelectInput>
                )}
              </FormField>
              <FormField label="Tipo de documento">
                {(a11y) => (
                  <SelectInput
                    {...a11y}
                    value={poDocType}
                    onChange={(e) => setPoDocType(e.target.value as typeof poDocType)}
                  >
                    <option value="FACTURA">Factura</option>
                    <option value="BOLETA">Boleta</option>
                    <option value="GUIA">Guía de remisión</option>
                    <option value="RECIBO">Recibo interno</option>
                  </SelectInput>
                )}
              </FormField>
              <FormField label="Serie y número" optional>
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    value={poDocNumber}
                    onChange={(e) => setPoDocNumber(e.target.value)}
                    placeholder="Ej. F001-00415"
                  />
                )}
              </FormField>
            </div>

            <div
              className="p-3.5 border space-y-3"
              style={{
                borderColor: poErrors.items ? '#dc2626' : 'var(--border-subtle)',
                backgroundColor: 'var(--bg-subtle)',
                borderRadius: 'var(--radius-panel)',
              }}
            >
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                Productos recibidos
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_5.5rem_7.5rem_auto] gap-2.5 items-end">
                <FormField label="Producto">
                  {(a11y) => (
                    <SelectInput
                      {...a11y}
                      compact
                      value={selectedProdId}
                      onChange={(e) => handleSelectProd(e.target.value)}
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
                <FormField label="Cantidad">
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      compact
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={lineQty}
                      onChange={(e) => setLineQty(e.target.value)}
                      placeholder="1"
                      className="font-mono-num text-center"
                    />
                  )}
                </FormField>
                <FormField label="Costo unit.">
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      compact
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min={0}
                      value={lineCost}
                      onChange={(e) => setLineCost(e.target.value)}
                      placeholder="0.00"
                      leftAddon="S/"
                      className="font-mono-num"
                    />
                  )}
                </FormField>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleAddPoLine}
                >
                  <Plus className="w-4 h-4" />
                  <span>Añadir</span>
                </Button>
              </div>

              {draftLines.length > 0 && (
                <div className="space-y-1.5">
                  {draftLines.map((l) => {
                    const prod = products.find((p) => p.id === l.productId)
                    if (!prod) return null
                    return (
                      <div
                        key={l.productId}
                        className="flex items-center justify-between gap-2 px-3 py-2 border text-xs"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          borderRadius: 'var(--radius-control)',
                        }}
                      >
                        <span className="truncate">
                          <strong className="font-mono-num">{l.qty}×</strong> {prod.name}{' '}
                          <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                            (@ {formatCurrency(l.unitCost)})
                          </span>
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono-num font-bold" style={{ color: 'var(--brand-accent)' }}>
                            {formatCurrency(l.qty * l.unitCost)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftLines((prev) => prev.filter((x) => x.productId !== l.productId))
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
                    <span>Total de la compra</span>
                    <span className="font-mono-num" style={{ color: 'var(--brand-accent)' }}>
                      {formatCurrency(draftPoTotal)}
                    </span>
                  </div>
                </div>
              )}
              {poErrors.items && (
                <p role="alert" className="text-[11px] font-medium text-red-700">
                  {poErrors.items}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <FormField label="Estado de pago">
                {(a11y) => (
                  <SelectInput
                    {...a11y}
                    value={poPayStatus}
                    onChange={(e) => setPoPayStatus(e.target.value as 'PAID' | 'PENDING')}
                  >
                    <option value="PAID">Pagado</option>
                    <option value="PENDING">Por pagar (crédito)</option>
                  </SelectInput>
                )}
              </FormField>
              {poPayStatus === 'PAID' && (
                <FormField label="Medio de pago">
                  {(a11y) => (
                    <SelectInput
                      {...a11y}
                      value={poPayMethod}
                      onChange={(e) => setPoPayMethod(e.target.value as SinglePaymentMethod)}
                    >
                      {SINGLE_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {PAYMENT_CHANNELS[m].label}
                        </option>
                      ))}
                    </SelectInput>
                  )}
                </FormField>
              )}
              <FormField label="Observaciones" optional className={poPayStatus === 'PENDING' ? 'sm:col-span-2' : ''}>
                {(a11y) => <TextInput {...a11y} value={poNotes} onChange={(e) => setPoNotes(e.target.value)} placeholder="Opcional" />}
              </FormField>
            </div>
          </ModalBody>

          <ModalFooter>
            <Button type="button" variant="secondary" onClick={() => setPoModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="accent">
              Confirmar ingreso al stock
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* Modal Detalle Compra */}
      <Modal
        open={Boolean(detailPo)}
        onClose={() => setDetailPo(null)}
        labelledBy="po-detail-title"
        maxWidthClass="max-w-lg"
        noPadding
      >
        {detailPo && (
          <>
            <ModalHeader
              id="po-detail-title"
              title={`${detailPo.purchaseNumber} · ${detailPo.documentType} ${detailPo.documentNumber}`}
              subtitle={`${detailPo.supplierName} · ${formatDateTime(detailPo.createdAt)}`}
              onClose={() => setDetailPo(null)}
            />
            <ModalBody>
              <div className="space-y-1.5">
                {detailPo.items.map((item, idx) => (
                  <div
                    key={`${item.productId}-${idx}`}
                    className="flex items-center justify-between px-3 py-2 border text-xs"
                    style={{ borderColor: 'var(--border-subtle)', borderRadius: 'var(--radius-control)' }}
                  >
                    <div>
                      <p className="font-semibold">{item.productName}</p>
                      <p className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {item.qty} u. × {formatCurrency(item.unitCost)}
                      </p>
                    </div>
                    <span className="font-mono-num font-bold">{formatCurrency(item.totalCost)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between pt-2 border-t text-sm font-bold" style={{ borderColor: 'var(--border-subtle)' }}>
                <span>Total</span>
                <span className="font-mono-num" style={{ color: 'var(--brand-accent)' }}>
                  {formatCurrency(detailPo.total)}
                </span>
              </div>
            </ModalBody>
          </>
        )}
      </Modal>
    </div>
  )
}
