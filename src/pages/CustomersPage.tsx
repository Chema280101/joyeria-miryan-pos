import { useMemo, useState, type FormEvent } from 'react'
import {
  DownloadSimple,
  Eye,
  Envelope,
  MapPin,
  PencilSimple,
  Phone,
  Plus,
  Receipt,
  PaperPlaneTilt,
  Trash,
  X,
} from '@phosphor-icons/react'
import {
  useBoutiqueStore,
  type Customer,
  type CustomerSegment,
  type Sale,
} from '@/store/useBoutiqueStore'
import { Button } from '@/components/ui/Button'
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable'
import { FilterToolbar } from '@/components/ui/FilterToolbar'
import { FormField, SelectInput, TextInput } from '@/components/ui/FormField'
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/ui/Modal'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SaleReceiptModal } from '@/components/SaleReceiptModal'
import { cn, formatCurrency, formatDateTime } from '@/lib/utils'

interface CustomerFormErrors {
  name?: string
  docNumber?: string
  email?: string
}

const SEGMENT_META: Record<
  CustomerSegment,
  { label: string; bg: string; text: string }
> = {
  RETAIL: {
    label: 'Minorista',
    bg: 'var(--bg-muted)',
    text: 'var(--text-secondary)',
  },
  WHOLESALE: {
    label: 'Mayorista',
    bg: '#eef2ff',
    text: '#1d4ed8',
  },
  VIP: {
    label: 'VIP',
    bg: 'var(--brand-accent-soft)',
    text: 'var(--brand-accent-text)',
  },
}

const EMPTY_FORM: Omit<Customer, 'id' | 'createdAt'> = {
  name: '',
  docType: '1',
  docNumber: '',
  phone: '',
  email: '',
  address: '',
  segment: 'RETAIL',
  notes: '',
}

interface CustomerWithStats extends Customer {
  ordersCount: number
  totalSpent: number
  lastPurchaseAt: string | null
  customerSales: Sale[]
}

export function CustomersPage() {
  const {
    customers,
    sales,
    settings,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    showToast,
  } = useBoutiqueStore()

  const [segmentFilter, setSegmentFilter] = useState<'ALL' | CustomerSegment>('ALL')
  const [sortBy, setSortBy] = useState<'SPENT_DESC' | 'RECENT' | 'NAME_ASC' | 'ORDERS_DESC'>('SPENT_DESC')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Form Modal
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formErrors, setFormErrors] = useState<CustomerFormErrors>({})
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  // Detail & History Modal
  const [detailCustomer, setDetailCustomer] = useState<CustomerWithStats | null>(null)
  const [previewSale, setPreviewSale] = useState<Sale | null>(null)

  const enrichedCustomers = useMemo<CustomerWithStats[]>(() => {
    return customers.map((c) => {
      const docClean = c.docNumber.trim()
      const nameClean = c.name.trim().toLowerCase()
      const customerSales = sales.filter((s) => {
        if (docClean && s.customerDocNumber.trim() === docClean) return true
        return s.customerName.trim().toLowerCase() === nameClean
      })
      const totalSpent = customerSales.reduce((acc, s) => acc + s.total, 0)
      const lastPurchaseAt = customerSales[0]?.createdAt || null
      return {
        ...c,
        ordersCount: customerSales.length,
        totalSpent,
        lastPurchaseAt,
        customerSales,
      }
    })
  }, [customers, sales])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = enrichedCustomers.filter((c) => {
      if (segmentFilter !== 'ALL' && c.segment !== segmentFilter) return false
      if (!q) return true
      return (
        c.name.toLowerCase().includes(q) ||
        c.docNumber.toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
      )
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'SPENT_DESC') return b.totalSpent - a.totalSpent
      if (sortBy === 'ORDERS_DESC') return b.ordersCount - a.ordersCount
      if (sortBy === 'NAME_ASC') return a.name.localeCompare(b.name, 'es')
      return b.createdAt.localeCompare(a.createdAt)
    })
  }, [enrichedCustomers, segmentFilter, search, sortBy])

  const wholesaleCount = customers.filter((c) => c.segment === 'WHOLESALE').length
  const vipCount = customers.filter((c) => c.segment === 'VIP').length
  const totalCustomerSpend = enrichedCustomers.reduce((acc, c) => acc + c.totalSpent, 0)
  const avgSpend = customers.length > 0 ? totalCustomerSpend / customers.length : 0

  const openNew = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setFormErrors({})
    setFormOpen(true)
  }

  const openEdit = (c: Customer) => {
    setEditingId(c.id)
    setForm({
      name: c.name,
      docType: c.docType,
      docNumber: c.docNumber,
      phone: c.phone || '',
      email: c.email || '',
      address: c.address || '',
      segment: c.segment,
      notes: c.notes || '',
    })
    setFormErrors({})
    setFormOpen(true)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const errs: CustomerFormErrors = {}
    const nameTrim = form.name.trim()
    const docTrim = form.docNumber.trim()
    const emailTrim = (form.email || '').trim()

    if (!nameTrim) {
      errs.name = 'Ingresa el nombre o razón social del cliente.'
    }
    if (form.docType === '1' && docTrim && !/^\d{8}$/.test(docTrim)) {
      errs.docNumber = 'El DNI debe tener 8 dígitos.'
    }
    if (form.docType === '6' && docTrim && !/^\d{11}$/.test(docTrim)) {
      errs.docNumber = 'El RUC debe tener 11 dígitos.'
    }
    if (emailTrim && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      errs.email = 'Ingresa un correo electrónico válido.'
    }

    setFormErrors(errs)
    if (Object.keys(errs).length > 0) return

    const payload: Omit<Customer, 'id' | 'createdAt'> = {
      name: nameTrim,
      docType: form.docType,
      docNumber: form.docType === '0' ? '' : docTrim,
      phone: (form.phone || '').trim(),
      email: emailTrim,
      address: (form.address || '').trim(),
      segment: form.segment,
      notes: (form.notes || '').trim(),
    }

    if (editingId) {
      updateCustomer(editingId, payload)
      showToast('Ficha de cliente actualizada')
    } else {
      addCustomer(payload)
      showToast('Cliente registrado')
    }
    setFormOpen(false)
  }

  const handleExportCsv = () => {
    const headers = [
      'Nombre',
      'Segmento',
      'TipoDoc',
      'NumeroDoc',
      'Telefono',
      'Correo',
      'Direccion',
      'Compras',
      'TotalComprado',
    ]
    const rows = filtered.map((c) => [
      `"${c.name.replace(/"/g, '""')}"`,
      SEGMENT_META[c.segment].label,
      c.docType === '6' ? 'RUC' : c.docType === '1' ? 'DNI' : '-',
      `"${c.docNumber || '-'}"`,
      `"${c.phone || ''}"`,
      `"${c.email || ''}"`,
      `"${(c.address || '').replace(/"/g, '""')}"`,
      c.ordersCount,
      c.totalSpent.toFixed(2),
    ])
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `clientes-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    showToast(`Exportados ${filtered.length} clientes a CSV`)
  }

  const buildWhatsAppHref = (phone?: string, name?: string) => {
    const clean = (phone || '').replace(/\D/g, '')
    if (!clean) return ''
    const greeting = `Hola ${name || ''}, te escribimos de ${settings.storeName}.`
    return `https://wa.me/51${clean}?text=${encodeURIComponent(greeting.trim())}`
  }

  const activeFiltersCount =
    (segmentFilter !== 'ALL' ? 1 : 0) +
    (sortBy !== 'SPENT_DESC' ? 1 : 0) +
    (search.trim() !== '' ? 1 : 0)

  const resetFilters = () => {
    setSegmentFilter('ALL')
    setSortBy('SPENT_DESC')
    setSearch('')
    setPage(1)
  }

  const columns: DataTableColumn<CustomerWithStats>[] = [
    {
      key: 'name',
      header: 'Cliente',
      sortable: true,
      sortValue: (c) => c.name,
      render: (c) => {
        const meta = SEGMENT_META[c.segment]
        const initials = c.name
          .split(' ')
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || '')
          .join('')
        return (
          <div className="flex items-center gap-3 min-w-[180px]">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--text-primary)',
              }}
            >
              {initials || 'CL'}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="font-semibold truncate">{c.name}</p>
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0"
                  style={{ backgroundColor: meta.bg, color: meta.text }}
                >
                  {meta.label}
                </span>
              </div>
              {c.notes && (
                <p className="text-[11px] truncate max-w-[230px]" style={{ color: 'var(--text-muted)' }}>
                  {c.notes}
                </p>
              )}
            </div>
          </div>
        )
      },
    },
    {
      key: 'doc',
      header: 'Documento',
      cellClassName: 'font-mono-num whitespace-nowrap',
      render: (c) =>
        c.docNumber ? (
          <span>
            <span className="text-[11px] mr-1.5" style={{ color: 'var(--text-muted)' }}>
              {c.docType === '6' ? 'RUC' : 'DNI'}
            </span>
            {c.docNumber}
          </span>
        ) : (
          <span style={{ color: 'var(--text-muted)' }}>—</span>
        ),
    },
    {
      key: 'contact',
      header: 'Contacto',
      render: (c) => (
        <div className="space-y-0.5 text-xs">
          {c.phone ? (
            <div className="flex items-center gap-2">
              <span className="font-mono-num">{c.phone}</span>
              <a
                href={buildWhatsAppHref(c.phone, c.name)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                title="Escribir por WhatsApp"
                className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
              >
                <PaperPlaneTilt className="w-2.5 h-2.5" />
                WA
              </a>
            </div>
          ) : (
            <span style={{ color: 'var(--text-muted)' }}>Sin teléfono</span>
          )}
          {c.email && (
            <p className="text-[11px] truncate max-w-[180px]" style={{ color: 'var(--text-muted)' }}>
              {c.email}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'orders',
      header: 'Compras',
      align: 'center',
      sortable: true,
      sortValue: (c) => c.ordersCount,
      cellClassName: 'font-mono-num whitespace-nowrap',
      render: (c) => (
        <div>
          <span className="font-bold">{c.ordersCount}</span>
          {c.lastPurchaseAt && (
            <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              Últ: {new Date(c.lastPurchaseAt).toLocaleDateString('es-PE')}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'spent',
      header: 'Total comprado',
      align: 'right',
      sortable: true,
      sortValue: (c) => c.totalSpent,
      cellClassName: 'font-mono-num font-bold whitespace-nowrap',
      render: (c) => formatCurrency(c.totalSpent, settings.currency),
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      cellClassName: 'whitespace-nowrap',
      render: (c) => (
        <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setDetailCustomer(c)}
            leftIcon={<Eye className="w-3.5 h-3.5" />}
          >
            Historial
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => openEdit(c)}
            aria-label={`Editar ${c.name}`}
            title="Editar cliente"
          >
            <PencilSimple className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setConfirmDeleteId(c.id)}
            aria-label={`Eliminar ${c.name}`}
            title="Eliminar cliente"
            className="text-red-600 hover:bg-red-50"
          >
            <Trash className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">Clientes</h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Minoristas, mayoristas y clientes frecuentes
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="md"
            onClick={handleExportCsv}
            leftIcon={<DownloadSimple className="w-3.5 h-3.5" />}
          >
            Exportar CSV
          </Button>
          <Button
            variant="accent"
            size="md"
            onClick={openNew}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Nuevo cliente
          </Button>
        </div>
      </div>

      {/* Unified Summary Metric Strip */}
      <div
        className="metric-strip grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="p-4 space-y-1" style={{ borderColor: 'var(--border-subtle)' }}>
          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Clientes registrados
          </p>
          <p className="font-mono-num text-2xl font-bold">{customers.length}</p>
        </div>
        <div className="p-4 space-y-1" style={{ borderColor: 'var(--border-subtle)' }}>
          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Mayoristas
          </p>
          <p className="font-mono-num text-2xl font-bold">{wholesaleCount}</p>
        </div>
        <div className="p-4 space-y-1" style={{ borderColor: 'var(--border-subtle)' }}>
          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Clientes VIP
          </p>
          <p className="font-mono-num text-2xl font-bold">{vipCount}</p>
        </div>
        <div
          className="p-4 space-y-1 border-t-[2.5px]"
          style={{ borderColor: 'var(--border-subtle)', borderTopColor: 'var(--brand-accent)' }}
        >
          <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            Gasto promedio
          </p>
          <p className="font-mono-num text-2xl font-bold" style={{ color: 'var(--brand-accent)' }}>
            {formatCurrency(avgSpend, settings.currency)}
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <FilterToolbar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val)
          setPage(1)
        }}
        searchPlaceholder="Buscar por nombre, DNI/RUC, teléfono o correo..."
        searchAriaLabel="Buscar clientes"
        activeFiltersCount={activeFiltersCount}
        onResetFilters={resetFilters}
        resultsSummary={
          activeFiltersCount > 0
            ? `${filtered.length} de ${customers.length} clientes coinciden`
            : undefined
        }
      >
        <SegmentedControl
          value={segmentFilter}
          onChange={(val) => {
            setSegmentFilter(val)
            setPage(1)
          }}
          ariaLabel="Filtrar clientes por segmento"
          options={[
            { value: 'ALL', label: 'Todos' },
            { value: 'RETAIL', label: 'Minoristas' },
            { value: 'WHOLESALE', label: 'Mayoristas' },
            { value: 'VIP', label: 'VIP' },
          ]}
        />

        <SelectInput
          compact
          aria-label="Ordenar clientes"
          value={sortBy}
          onChange={(e) => {
            setSortBy(e.target.value as typeof sortBy)
            setPage(1)
          }}
          className="w-auto"
        >
          <option value="SPENT_DESC">Orden: Mayor gasto</option>
          <option value="ORDERS_DESC">Orden: Más compras</option>
          <option value="RECENT">Orden: Más recientes</option>
          <option value="NAME_ASC">Orden: Nombre A–Z</option>
        </SelectInput>
      </FilterToolbar>

      {/* Customers Table */}
      <DataTable<CustomerWithStats>
        data={filtered}
        keyExtractor={(c) => c.id}
        onRowClick={(c) => setDetailCustomer(c)}
        emptyTitle="No se encontraron clientes"
        emptyDescription="Prueba ajustando los filtros o registra un nuevo cliente."
        emptyAction={
          activeFiltersCount > 0 ? (
            <Button variant="secondary" size="sm" onClick={resetFilters}>
              Limpiar filtros
            </Button>
          ) : (
            <Button variant="accent" size="sm" onClick={openNew} leftIcon={<Plus className="w-3.5 h-3.5" />}>
              Registrar primer cliente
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
          itemLabel: 'clientes',
        }}
        columns={columns}
      />

      {/* Create / Edit Customer Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        labelledBy="customer-form-title"
        maxWidthClass="max-w-lg"
        noPadding
      >
        <ModalHeader
          id="customer-form-title"
          title={editingId ? 'Editar cliente' : 'Nuevo cliente'}
          onClose={() => setFormOpen(false)}
          closeLabel="Cerrar formulario"
        />

        <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 min-h-0">
          <ModalBody>
          <FormField id="cust-name" label="Nombre completo o razón social" required error={formErrors.name}>
            {(a11y) => (
              <TextInput
                {...a11y}
                value={form.name}
                onChange={(e) => {
                  setForm((p) => ({ ...p, name: e.target.value }))
                  if (formErrors.name) setFormErrors((p) => ({ ...p, name: undefined }))
                }}
                placeholder="Ej. Camila Mendoza o Inversiones Rosa SAC"
              />
            )}
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField id="cust-doctype" label="Tipo doc.">
              {(a11y) => (
                <SelectInput
                  {...a11y}
                  value={form.docType}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      docType: e.target.value as Customer['docType'],
                    }))
                  }
                >
                  <option value="1">DNI</option>
                  <option value="6">RUC</option>
                  <option value="0">Sin doc.</option>
                </SelectInput>
              )}
            </FormField>

            <div className="sm:col-span-2">
              <FormField id="cust-docnum" label="Número de documento" error={formErrors.docNumber}>
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    disabled={form.docType === '0'}
                    value={form.docNumber}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, docNumber: e.target.value }))
                      if (formErrors.docNumber) setFormErrors((p) => ({ ...p, docNumber: undefined }))
                    }}
                    placeholder={form.docType === '6' ? '11 dígitos' : '8 dígitos'}
                    className="font-mono-num"
                  />
                )}
              </FormField>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="cust-segment" label="Tipo de cliente">
              {(a11y) => (
                <SelectInput
                  {...a11y}
                  value={form.segment}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, segment: e.target.value as CustomerSegment }))
                  }
                >
                  <option value="RETAIL">Minorista</option>
                  <option value="WHOLESALE">Mayorista</option>
                  <option value="VIP">VIP / Frecuente</option>
                </SelectInput>
              )}
            </FormField>

            <FormField id="cust-phone" label="Teléfono / WhatsApp">
              {(a11y) => (
                <TextInput
                  {...a11y}
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="999888777"
                  className="font-mono-num"
                />
              )}
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="cust-email" label="Correo electrónico" error={formErrors.email}>
              {(a11y) => (
                <TextInput
                  {...a11y}
                  type="email"
                  value={form.email}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, email: e.target.value }))
                    if (formErrors.email) setFormErrors((p) => ({ ...p, email: undefined }))
                  }}
                  placeholder="cliente@correo.com"
                />
              )}
            </FormField>

            <FormField id="cust-address" label="Dirección / Distrito">
              {(a11y) => (
                <TextInput
                  {...a11y}
                  value={form.address}
                  onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Av. / Distrito..."
                />
              )}
            </FormField>
          </div>

          <FormField id="cust-notes" label="Notas o preferencias">
            {(a11y) => (
              <TextInput
                {...a11y}
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Ej. Compra por docena, prefiere acero rose..."
              />
            )}
          </FormField>

          </ModalBody>
          <ModalFooter>
            <Button type="button" variant="secondary" size="md" onClick={() => setFormOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="accent" size="md">
              {editingId ? 'Guardar cambios' : 'Registrar cliente'}
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* Confirm Delete Modal */}
      <Modal
        open={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        maxWidthClass="max-w-sm"
        labelledBy="cust-delete-title"
        noPadding
      >
        <ModalHeader
          id="cust-delete-title"
          title="¿Eliminar cliente?"
          onClose={() => setConfirmDeleteId(null)}
        />
        <ModalBody>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Se eliminará la ficha del directorio. Sus ventas históricas seguirán intactas en el registro de ventas.
          </p>
        </ModalBody>
        <ModalFooter>
          <Button variant="secondary" size="sm" onClick={() => setConfirmDeleteId(null)}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              if (confirmDeleteId) {
                deleteCustomer(confirmDeleteId)
                showToast('Cliente eliminado del directorio', 'info')
                setConfirmDeleteId(null)
              }
            }}
          >
            Eliminar
          </Button>
        </ModalFooter>
      </Modal>

      {/* Customer Profile & Purchase History Modal */}
      <Modal
        open={Boolean(detailCustomer)}
        onClose={() => setDetailCustomer(null)}
        maxWidthClass="max-w-2xl"
        labelledBy="cust-detail-title"
        className="p-0 overflow-hidden"
      >
        {detailCustomer && (
          <div className="flex flex-col max-h-[88vh]">
            <div
              className="px-6 py-4 border-b flex items-start justify-between gap-3"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 id="cust-detail-title" className="font-heading text-lg font-bold truncate">
                    {detailCustomer.name}
                  </h2>
                  <span
                    className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: SEGMENT_META[detailCustomer.segment].bg,
                      color: SEGMENT_META[detailCustomer.segment].text,
                    }}
                  >
                    {SEGMENT_META[detailCustomer.segment].label}
                  </span>
                </div>
                <p className="font-mono-num text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {detailCustomer.docNumber
                    ? `${detailCustomer.docType === '6' ? 'RUC' : 'DNI'} ${detailCustomer.docNumber}`
                    : 'Sin documento registrado'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setDetailCustomer(null)}
                aria-label="Cerrar perfil"
                className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-black/5 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {/* Contact & Stats */}
              <div className="metric-strip grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]">
                <div className="p-3.5">
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Total comprado
                  </p>
                  <p className="font-mono-num text-lg font-bold mt-0.5">
                    {formatCurrency(detailCustomer.totalSpent, settings.currency)}
                  </p>
                </div>
                <div className="p-3.5">
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Compras realizadas
                  </p>
                  <p className="font-mono-num text-lg font-bold mt-0.5">
                    {detailCustomer.ordersCount}
                  </p>
                </div>
                <div className="p-3.5">
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Ticket promedio
                  </p>
                  <p className="font-mono-num text-lg font-bold mt-0.5">
                    {formatCurrency(
                      detailCustomer.ordersCount > 0
                        ? detailCustomer.totalSpent / detailCustomer.ordersCount
                        : 0,
                      settings.currency
                    )}
                  </p>
                </div>
              </div>

              {/* Contact Info */}
              <div className="flex flex-wrap items-center gap-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {detailCustomer.phone && (
                  <span className="inline-flex items-center gap-1.5 font-mono-num">
                    <Phone className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
                    {detailCustomer.phone}
                  </span>
                )}
                {detailCustomer.email && (
                  <span className="inline-flex items-center gap-1.5">
                    <Envelope className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
                    {detailCustomer.email}
                  </span>
                )}
                {detailCustomer.address && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
                    {detailCustomer.address}
                  </span>
                )}
              </div>

              {detailCustomer.notes && (
                <div
                  className="p-3 rounded-xl border text-xs"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <span className="font-semibold">Notas: </span>
                  {detailCustomer.notes}
                </div>
              )}

              {/* Purchase History */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  Historial de compras ({detailCustomer.customerSales.length})
                </h3>
                {detailCustomer.customerSales.length === 0 ? (
                  <div
                    className="p-6 rounded-xl border text-center text-xs"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                  >
                    Aún no tiene ventas asociadas con este nombre o documento.
                  </div>
                ) : (
                  <div
                    className="border rounded-xl divide-y overflow-hidden"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    {detailCustomer.customerSales.map((s) => (
                      <div
                        key={s.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--bg-subtle)] transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num text-xs font-bold">
                              {s.fiscalSeriesNumber || s.saleNumber}
                            </span>
                            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              {formatDateTime(s.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                            {s.items.map((i) => `${i.qty}× ${i.productName}`).join(', ')}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="font-mono-num text-sm font-bold">
                            {formatCurrency(s.total, settings.currency)}
                          </span>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setPreviewSale(s)}
                            leftIcon={<Receipt className="w-3.5 h-3.5" />}
                          >
                            Ticket
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div
              className="px-6 py-3.5 border-t flex items-center justify-between gap-2"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}
            >
              <div>
                {detailCustomer.phone && (
                  <a
                    href={buildWhatsAppHref(detailCustomer.phone, detailCustomer.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
                  >
                    <PaperPlaneTilt className="w-3.5 h-3.5" />
                    Escribir por WhatsApp
                  </a>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const target = detailCustomer
                    setDetailCustomer(null)
                    openEdit(target)
                  }}
                  leftIcon={<PencilSimple className="w-3.5 h-3.5" />}
                >
                  Editar
                </Button>
                <Button variant="primary" size="sm" onClick={() => setDetailCustomer(null)}>
                  Cerrar
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Ticket Preview from Customer History */}
      <SaleReceiptModal
        sale={previewSale}
        onClose={() => setPreviewSale(null)}
        labelledBy="cust-sale-preview-title"
      />
    </div>
  )
}
