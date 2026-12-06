import { useState, useEffect, useRef, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  Plus,
  Minus,
  X,
  Trash,
  Package,
  ShoppingBag,
  DeviceMobile,
  Money,
  CreditCard,
  ArrowsLeftRight,
  Lock,
  PauseCircle,
  Play,
  Gift,
} from '@phosphor-icons/react'
import {
  useBoutiqueStore,
  getEffectiveUnitPrice,
  type HeldOrder,
  type Product,
  type Sale,
  type SaleDocumentType,
  type SinglePaymentMethod,
  type SplitPayment,
} from '@/store/useBoutiqueStore'
import { Button, buttonStyles } from '@/components/ui/Button'
import { FormField, SearchInput, SelectInput, TextInput } from '@/components/ui/FormField'
import { DataGrid } from '@/components/ui/DataGrid'
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/ui/Modal'
import { SaleReceiptModal } from '@/components/SaleReceiptModal'
import { PaymentBrandIcon } from '@/components/ui/PaymentBrandIcon'
import { cn, formatCurrency, PAYMENT_CHANNELS } from '@/lib/utils'

const PAYMENT_OPTIONS: {
  id: SinglePaymentMethod
  label: string
  icon: typeof DeviceMobile
  color: string
  bgSoft: string
}[] = [
  { id: 'YAPE', label: PAYMENT_CHANNELS.YAPE.shortLabel, icon: DeviceMobile, color: PAYMENT_CHANNELS.YAPE.color, bgSoft: PAYMENT_CHANNELS.YAPE.bgSoft },
  { id: 'PLIN', label: PAYMENT_CHANNELS.PLIN.shortLabel, icon: DeviceMobile, color: PAYMENT_CHANNELS.PLIN.color, bgSoft: PAYMENT_CHANNELS.PLIN.bgSoft },
  { id: 'CASH', label: PAYMENT_CHANNELS.CASH.shortLabel, icon: Money, color: PAYMENT_CHANNELS.CASH.color, bgSoft: PAYMENT_CHANNELS.CASH.bgSoft },
  { id: 'CARD', label: PAYMENT_CHANNELS.CARD.shortLabel, icon: CreditCard, color: PAYMENT_CHANNELS.CARD.color, bgSoft: PAYMENT_CHANNELS.CARD.bgSoft },
  {
    id: 'TRANSFER',
    label: PAYMENT_CHANNELS.TRANSFER.shortLabel,
    icon: ArrowsLeftRight,
    color: PAYMENT_CHANNELS.TRANSFER.color,
    bgSoft: PAYMENT_CHANNELS.TRANSFER.bgSoft,
  },
]

export function POSPage() {
  const {
    products,
    customers,
    cart,
    heldOrders,
    cashSessions,
    settings,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    restoreCart,
    addHeldOrder,
    removeHeldOrder,
    completeSale,
    showToast,
  } = useBoutiqueStore()

  const searchInputRef = useRef<HTMLInputElement>(null)
  const openSession = cashSessions.find((s) => s.status === 'OPEN')

  const [selectedCategory, setSelectedCategory] = useState('Todas')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(12)
  const [discount, setDiscount] = useState(0)
  const [discountMode, setDiscountMode] = useState<'AMOUNT' | 'PERCENT'>('AMOUNT')
  const [isGift, setIsGift] = useState(false)
  const [giftNote, setGiftNote] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const [quickMethod, setQuickMethod] = useState<SinglePaymentMethod>('YAPE')

  // Checkout Modal State
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [isMixed, setIsMixed] = useState(false)
  const [primaryMethod, setPrimaryMethod] = useState<SinglePaymentMethod>('YAPE')
  const [primaryRef, setPrimaryRef] = useState('')
  const [cashTendered, setCashTendered] = useState('')
  const [mixedRows, setMixedRows] = useState<SplitPayment[]>([
    { method: 'YAPE', amount: 0 },
    { method: 'CASH', amount: 0 },
  ])
  const [docType, setDocType] = useState<SaleDocumentType>('INTERNAL')
  const [customerName, setCustomerName] = useState('Cliente Varios')
  const [customerDocNumber, setCustomerDocNumber] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [checkoutErrors, setCheckoutErrors] = useState<{
    customerName?: string
    customerDocNumber?: string
    mixedBalance?: string
  }>({})
  const [processing, setProcessing] = useState(false)
  const [completedSale, setCompletedSale] = useState<Sale | null>(null)
  const [variantPickerProduct, setVariantPickerProduct] = useState<Product | null>(null)

  const currencySymbol = settings.currency === 'USD' ? '$' : 'S/'

  const categories = ['Todas', ...settings.categories]

  const filteredProducts = products.filter((p) => {
    if (!p.active) return false
    const matchCat = selectedCategory === 'Todas' || p.category === selectedCategory
    const q = search.toLowerCase().trim()
    const matchSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      (p.barcode || '').toLowerCase().includes(q) ||
      (p.brand || '').toLowerCase().includes(q) ||
      (p.color || '').toLowerCase().includes(q) ||
      Boolean(
        p.variants?.some(
          (v) =>
            v.name.toLowerCase().includes(q) ||
            v.sku.toLowerCase().includes(q) ||
            (v.barcode || '').toLowerCase().includes(q)
        )
      )
    return matchCat && matchSearch
  })

  const subtotal = cart.reduce(
    (acc, item) => acc + getEffectiveUnitPrice(item.product, item.qty, item.variantId) * item.qty,
    0
  )
  const discountAmount =
    discountMode === 'PERCENT'
      ? Math.min(subtotal, Number(((subtotal * Math.min(100, discount)) / 100).toFixed(2)))
      : Math.min(subtotal, discount)
  const total = Math.max(0, Number((subtotal - discountAmount).toFixed(2)))
  const totalItems = cart.reduce((acc, item) => acc + item.qty, 0)

  useEffect(() => {
    if (!confirmClear) return
    const timer = window.setTimeout(() => setConfirmClear(false), 3000)
    return () => window.clearTimeout(timer)
  }, [confirmClear])

  const handleHoldOrder = () => {
    if (cart.length === 0) return
    const label = `Cuenta ${heldOrders.length + 1}`
    addHeldOrder({
      label,
      items: cart,
      discount,
      discountMode,
      isGift,
      giftNote,
    })
    clearCart()
    setDiscount(0)
    setIsGift(false)
    setGiftNote('')
    showToast(`${label} puesta en espera`, 'info')
  }

  const handleResumeOrder = (order: HeldOrder) => {
    removeHeldOrder(order.id)
    if (cart.length > 0) {
      addHeldOrder({
        label: `Cuenta ${heldOrders.length + 1}`,
        items: cart,
        discount,
        discountMode,
        isGift,
        giftNote,
      })
    }
    restoreCart(order.items)
    setDiscount(order.discount)
    setDiscountMode(order.discountMode)
    setIsGift(order.isGift)
    setGiftNote(order.giftNote)
    showToast(`${order.label} retomada`)
  }

  const handleProductClick = (p: Product) => {
    if (p.stock <= 0) return
    if (p.variants && p.variants.length > 0) {
      setVariantPickerProduct(p)
      return
    }
    addToCart(p)
  }

  const handleSearchKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    const q = search.trim().toLowerCase()
    if (!q) return

    // Check exact variant barcode or SKU first
    for (const p of filteredProducts) {
      const matchedVariant = p.variants?.find(
        (v) =>
          v.stock > 0 &&
          ((v.barcode && v.barcode.toLowerCase() === q) || v.sku.toLowerCase() === q)
      )
      if (matchedVariant) {
        e.preventDefault()
        addToCart(p, matchedVariant.id)
        setSearch('')
        setPage(1)
        showToast(`+1 ${p.name} (${matchedVariant.name})`)
        return
      }
    }

    const exactMatch = filteredProducts.find(
      (p) =>
        p.stock > 0 &&
        ((p.barcode && p.barcode.toLowerCase() === q) || p.sku.toLowerCase() === q)
    )
    const target =
      exactMatch ||
      (filteredProducts.length === 1 && filteredProducts[0].stock > 0 ? filteredProducts[0] : null)
    if (target) {
      e.preventDefault()
      if (target.variants && target.variants.length > 0) {
        setVariantPickerProduct(target)
      } else {
        addToCart(target)
        showToast(`+1 ${target.name}`)
      }
      setSearch('')
      setPage(1)
    }
  }

  const openCheckout = () => {
    if (cart.length === 0) return
    if (!openSession) {
      showToast('La caja está cerrada. Abre un turno antes de cobrar.', 'error')
      return
    }
    setDocType('INTERNAL')
    setCustomerName('Cliente Varios')
    setCustomerDocNumber('')
    setCustomerPhone('')
    setPrimaryMethod(quickMethod)
    setPrimaryRef('')
    setCashTendered(total.toFixed(2))
    setIsMixed(false)
    const half = Number((total / 2).toFixed(2))
    setMixedRows([
      { method: 'YAPE', amount: half },
      { method: 'CASH', amount: Number((total - half).toFixed(2)) },
    ])
    setCheckoutErrors({})
    setCheckoutOpen(true)
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const inField =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT'

      if (e.key === '/' && !inField && !checkoutOpen && !completedSale) {
        e.preventDefault()
        searchInputRef.current?.focus()
      } else if (e.key === 'F9' && cart.length > 0 && !checkoutOpen && !completedSale) {
        e.preventDefault()
        openCheckout()
      } else if (e.key === 'Escape') {
        if (checkoutOpen) setCheckoutOpen(false)
        if (completedSale) setCompletedSale(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const handleConfirmSale = async (e?: FormEvent) => {
    e?.preventDefault()
    if (!openSession) {
      showToast('La caja está cerrada. Abre un turno antes de cobrar.', 'error')
      setCheckoutOpen(false)
      return
    }
    const breakdown: SplitPayment[] = isMixed
      ? mixedRows.filter((r) => r.amount > 0)
      : [{ method: primaryMethod, amount: total, reference: primaryRef || undefined }]

    const sumPaid = breakdown.reduce((acc, b) => acc + b.amount, 0)
    const nextErrors: {
      customerName?: string
      customerDocNumber?: string
      mixedBalance?: string
    } = {}

    if (Math.abs(sumPaid - total) > 0.05) {
      nextErrors.mixedBalance = `La suma (${formatCurrency(sumPaid, settings.currency)}) no coincide con el total (${formatCurrency(total, settings.currency)}).`
    }

    const docTrim = customerDocNumber.trim()
    if (docType === 'FACTURA') {
      if (!customerName.trim() || customerName.trim() === 'Cliente Varios') {
        nextErrors.customerName = 'Ingresa la razón social del cliente.'
      }
      if (!/^\d{11}$/.test(docTrim)) {
        nextErrors.customerDocNumber = 'Ingresa un RUC válido de 11 dígitos.'
      }
    } else if (docType === 'BOLETA' && docTrim && !/^\d{8}$/.test(docTrim)) {
      nextErrors.customerDocNumber = 'El DNI debe tener 8 dígitos.'
    }

    setCheckoutErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      return
    }

    setProcessing(true)
    const compiledNotes = isGift
      ? giftNote.trim()
        ? `Para regalo: ${giftNote.trim()}`
        : 'Empaque para regalo'
      : giftNote.trim() || undefined
    try {
      const sale = await completeSale({
        customerName: customerName.trim() || 'Cliente Varios',
        customerDocType:
          docType === 'FACTURA' ? '6' : customerDocNumber.trim().length === 8 ? '1' : '0',
        customerDocNumber: customerDocNumber.trim(),
        customerPhone: customerPhone.trim(),
        discount: discountAmount,
        paymentBreakdown: breakdown,
        documentType: docType,
        notes: compiledNotes,
      })
      setDiscount(0)
      setIsGift(false)
      setGiftNote('')
      setCheckoutOpen(false)
      setCompletedSale(sale)
      showToast(
        docType === 'INTERNAL'
          ? `Nota ${sale.saleNumber} registrada`
          : `${docType === 'FACTURA' ? 'Factura' : 'Boleta'} ${sale.fiscalSeriesNumber} emitida`
      )
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo registrar la venta', 'error')
    } finally {
      setProcessing(false)
    }
  }

  const tenderedNum = Number(cashTendered) || 0
  const changeDue = Math.max(0, Number((tenderedNum - total).toFixed(2)))
  const quickBills = Array.from(new Set([total, 20, 50, 100, 200].filter((v) => v >= total))).slice(
    0,
    4
  )

  return (
    <div
      className={cn(
        'grid grid-cols-1 xl:grid-cols-12 gap-6 items-start',
        cart.length > 0 && 'pb-24 xl:pb-0'
      )}
    >
      {/* Left: Tactile Product Catalog */}
      <div className="xl:col-span-8 space-y-4">
        {!openSession && (
          <div className="px-4 py-3 rounded-xl border bg-amber-50 border-amber-200 text-amber-950 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                <strong>Caja cerrada:</strong> abre un turno antes de cobrar para que tus ventas
                entren al arqueo.
              </span>
            </div>
            <Link
              to="/caja"
              className="font-semibold underline text-amber-900 hover:text-amber-700 shrink-0"
            >
              Abrir turno →
            </Link>
          </div>
        )}

        {/* Boutique Counter Header + Search & Categories */}
        <div className="panel p-4 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="font-heading text-2xl font-bold tracking-tight">
                Punto de venta
              </h1>
              <span className="font-mono-num text-xs px-2 py-0.5 rounded-[4px] border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                {filteredProducts.length} {filteredProducts.length === 1 ? 'pieza' : 'piezas'}
              </span>
              {openSession ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-[4px] bg-emerald-50 text-emerald-800 border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                  Turno abierto
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-[4px] bg-amber-50 text-amber-800 border border-amber-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  Caja cerrada
                </span>
              )}
            </div>

            <SearchInput
              ref={searchInputRef}
              value={search}
              onChange={(val) => {
                setSearch(val)
                setPage(1)
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Buscar pieza, SKU, material o color..."
              aria-label="Buscar producto, SKU o color"
              className="w-full sm:w-80"
              rightAddon={
                <kbd
                  className="hidden sm:inline-block absolute right-3 top-1/2 -translate-y-1/2 font-mono-num text-[10px] px-1.5 py-0.5 rounded border pointer-events-none"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--text-muted)',
                  }}
                >
                  /
                </kbd>
              }
            />
          </div>

          {/* Category Pills */}
          <div
            className="flex gap-1.5 overflow-x-auto pt-3 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {categories.map((cat) => {
              const active = selectedCategory === cat
              const count =
                cat === 'Todas'
                  ? products.filter((p) => p.active).length
                  : products.filter((p) => p.active && p.category === cat).length
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat)
                    setPage(1)
                  }}
                  className={cn(
                    'px-3 py-1.5 rounded-[5px] text-xs whitespace-nowrap border transition-all cursor-pointer inline-flex items-center gap-2 min-h-[34px]',
                    active ? 'font-bold shadow-xs' : 'font-medium hover:bg-black/[0.025]'
                  )}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-strong)',
                          borderTopWidth: '2.5px',
                          borderTopColor: 'var(--brand-accent)',
                          color: 'var(--text-primary)',
                        }
                      : {
                          backgroundColor: 'var(--bg-subtle)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }
                  }
                >
                  <span>{cat}</span>
                  <span
                    className="font-mono-num text-[10.5px] px-1.5 py-0.5 rounded-[4px] leading-none"
                    style={{
                      backgroundColor: active ? 'var(--brand-accent-soft)' : 'var(--bg-muted)',
                      color: active ? 'var(--brand-accent-text)' : 'var(--text-muted)',
                    }}
                  >
                    {count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Product Cards Grid with DataGrid + Pagination */}
        <DataGrid
          data={filteredProducts}
          keyExtractor={(p) => p.id}
          columns={4}
          mobileTwoCols
          gap="sm"
          emptyTitle={search ? `Sin resultados para "${search}"` : 'No hay productos en esta categoría'}
          emptyDescription="Prueba con otro nombre, código SKU o cambia de categoría."
          pagination={{
            page,
            pageSize,
            onPageChange: setPage,
            onPageSizeChange: (nextSize) => {
              setPageSize(nextSize)
              setPage(1)
            },
            pageSizeOptions: [8, 12, 24],
            itemLabel: 'productos',
          }}
          renderItem={(p) => {
            const outOfStock = p.stock <= 0
            const lowStock = p.stock > 0 && p.stock <= p.minStock
            const inCart = cart
              .filter((c) => c.product.id === p.id)
              .reduce((acc, c) => acc + c.qty, 0)
            return (
              <div
                role="button"
                tabIndex={outOfStock ? -1 : 0}
                aria-disabled={outOfStock}
                onClick={() => handleProductClick(p)}
                onKeyDown={(e) => {
                  if (!outOfStock && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault()
                    handleProductClick(p)
                  }
                }}
                className={cn(
                  'group panel-interactive w-full h-full text-left overflow-hidden flex flex-col relative select-none',
                  outOfStock ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                )}
                style={{
                  borderColor: inCart > 0 ? 'var(--brand-accent)' : 'var(--border-subtle)',
                  boxShadow:
                    inCart > 0
                      ? '0 0 0 1px var(--brand-accent), 0 8px 18px -6px color-mix(in srgb, var(--brand-accent) 28%, transparent)'
                      : undefined,
                }}
              >
                {/* Compact Catalog Module Header Strip */}
                <div
                  className="module-head px-2.5 py-1.5 flex items-center justify-between gap-1.5 w-full font-mono-num text-[10.5px]"
                >
                  <span className="font-semibold truncate" style={{ color: 'var(--text-secondary)' }}>
                    {p.sku}
                  </span>
                  {outOfStock ? (
                    <span className="px-1.5 py-0.5 rounded-[3px] font-bold uppercase text-[9.5px] bg-red-600 text-white leading-none">
                      Agotado
                    </span>
                  ) : lowStock ? (
                    <span className="px-1.5 py-0.5 rounded-[3px] font-bold text-[9.5px] bg-amber-100 text-amber-900 border border-amber-300 leading-none">
                      {p.stock} bajo
                    </span>
                  ) : (
                    <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {p.stock} disp.
                    </span>
                  )}
                </div>

                <div
                  className="aspect-[4/3] relative overflow-hidden w-full border-b"
                  style={{
                    backgroundColor: 'var(--bg-muted)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {p.imageUrl ? (
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <Package className="w-7 h-7 opacity-45" />
                    </div>
                  )}

                  {inCart > 0 && (
                    <span
                      className="absolute top-2 right-2 min-w-[26px] h-[26px] px-1.5 rounded-[5px] font-mono-num text-xs font-bold flex items-center justify-center shadow-sm text-white"
                      style={{ backgroundColor: 'var(--brand-accent)' }}
                    >
                      {inCart}
                    </span>
                  )}
                </div>

                <div className="p-3 flex-1 flex flex-col justify-between w-full gap-2">
                  <div>
                    <p className="text-[13px] font-semibold line-clamp-2 leading-snug">{p.name}</p>
                    <p className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                      {p.presentation}
                      {p.color ? ` · ${p.color}` : ''}
                    </p>
                  </div>

                  <div
                    className="flex items-center justify-between gap-2 pt-2 border-t"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <span
                      className="font-mono-num text-[15px] font-bold tracking-tight"
                      style={{
                        color: 'var(--brand-accent)',
                      }}
                    >
                      {formatCurrency(p.price, settings.currency)}
                    </span>
                    <div className="flex items-center gap-1">
                      {inCart > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            updateCartQty(p.id, inCart - 1)
                          }}
                          aria-label={`Restar ${p.name}`}
                          className="w-10 h-10 sm:w-8 sm:h-8 rounded-[5px] flex items-center justify-center border cursor-pointer hover:bg-black/5 transition-colors touch-manipulation"
                          style={{
                            borderColor: 'var(--border-strong)',
                            backgroundColor: 'var(--bg-surface)',
                          }}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <span
                        className="w-10 h-10 sm:w-8 sm:h-8 rounded-[5px] flex items-center justify-center transition-colors border"
                        style={{
                          backgroundColor: inCart > 0 ? 'var(--brand-accent)' : 'var(--bg-subtle)',
                          borderColor: inCart > 0 ? 'var(--brand-accent)' : 'var(--border-strong)',
                          color: inCart > 0 ? '#ffffff' : 'var(--text-primary)',
                        }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )
          }}
        />
      </div>

      {/* Right: Tactile Counter Ticket */}
      <div className="xl:col-span-4 xl:sticky xl:top-6 space-y-3">
        {/* Held Orders Bar */}
        {heldOrders.length > 0 && (
          <div className="panel p-3 space-y-2">
            <p className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
              Cuentas en espera ({heldOrders.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {heldOrders.map((ho) => {
                const hoTotal = ho.items.reduce((a, i) => a + i.product.price * i.qty, 0)
                return (
                  <button
                    key={ho.id}
                    type="button"
                    onClick={() => handleResumeOrder(ho)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer hover:bg-black/[0.03] transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-strong)',
                    }}
                  >
                    <Play className="w-3 h-3 text-emerald-700" />
                    <span>{ho.label}</span>
                    <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {formatCurrency(hoTotal, settings.currency)}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <div
          className="panel overflow-hidden flex flex-col xl:min-h-[calc(100dvh-7.5rem)]"
          style={{ borderColor: 'var(--border-strong)', boxShadow: 'var(--shadow-elevated)' }}
        >
          {/* Crisp Ink Ticket Header with Signal Red Top Rule */}
          <div
            className="px-5 py-4 flex items-center justify-between gap-2 shrink-0 border-t-[3px]"
            style={{
              backgroundColor: 'var(--brand-primary)',
              borderTopColor: 'var(--brand-accent)',
              color: '#ffffff',
            }}
          >
            <div>
              <h2 className="font-heading text-base font-bold leading-tight text-white">
                Cuenta actual
              </h2>
              <p className="font-mono-num text-xs text-white/75">
                {totalItems} {totalItems === 1 ? 'pieza' : 'piezas'} ·{' '}
                {formatCurrency(total, settings.currency)}
              </p>
            </div>

            {cart.length > 0 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleHoldOrder}
                  title="Poner cuenta en espera"
                  className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
                >
                  <PauseCircle className="w-3.5 h-3.5" />
                  <span>Pausar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (confirmClear) {
                      clearCart()
                      setConfirmClear(false)
                    } else {
                      setConfirmClear(true)
                    }
                  }}
                  className={cn(
                    'text-xs font-medium px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors',
                    confirmClear
                      ? 'bg-red-600 text-white hover:bg-red-700'
                      : 'bg-white/10 hover:bg-white/20 text-white'
                  )}
                >
                  {confirmClear ? '¿Vaciar?' : 'Vaciar'}
                </button>
              </div>
            )}
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            {cart.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-8 text-center space-y-5">
                <div className="space-y-1.5">
                  <ShoppingBag
                    className="w-6 h-6 mx-auto mb-2"
                    style={{ color: 'var(--text-muted)' }}
                    aria-hidden="true"
                  />
                  <p className="font-heading text-base font-semibold">Mostrador listo</p>
                  <p className="text-xs max-w-[230px] mx-auto leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    Selecciona una pieza del catálogo o escanea su SKU para iniciar la cuenta.
                  </p>
                </div>

                {/* Tactile keyboard shortcuts */}
                <div
                  className="w-full max-w-[260px] rounded-lg border p-3 space-y-2 text-[11px]"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-muted)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span>Buscar por nombre o SKU</span>
                    <kbd
                      className="font-mono-num px-1.5 py-0.5 rounded border text-[10px]"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
                    >
                      /
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Agregar coincidencia</span>
                    <kbd
                      className="font-mono-num px-1.5 py-0.5 rounded border text-[10px]"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
                    >
                      Enter
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Ir directo a cobrar</span>
                    <kbd
                      className="font-mono-num px-1.5 py-0.5 rounded border text-[10px]"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
                    >
                      F9
                    </kbd>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-3 flex-1 max-h-[340px] xl:max-h-none overflow-y-auto pr-1">
                  {cart.map((item) => {
                    const unitPrice = getEffectiveUnitPrice(
                      item.product,
                      item.qty,
                      item.variantId
                    )
                    const isWholesaleApplied =
                      Boolean(item.product.wholesalePrice) &&
                      Boolean(item.product.wholesaleMinQty) &&
                      item.qty >= (item.product.wholesaleMinQty || 0) &&
                      unitPrice === item.product.wholesalePrice
                    return (
                    <div
                      key={`${item.product.id}::${item.variantId || ''}`}
                      className="flex items-start justify-between gap-2.5 pb-3 border-b last:border-b-0"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div
                        className="w-9 h-9 rounded-lg border overflow-hidden shrink-0 flex items-center justify-center mt-0.5"
                        style={{
                          backgroundColor: 'var(--bg-muted)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        {item.product.imageUrl ? (
                          <img
                            src={item.product.imageUrl}
                            alt={item.product.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Package className="w-4 h-4 opacity-40" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold leading-snug">{item.product.name}</p>
                        {(item.variantName || isWholesaleApplied) && (
                          <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                            {item.variantName && (
                              <span
                                className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-black/5"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                {item.variantName}
                              </span>
                            )}
                            {isWholesaleApplied && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Mayorista
                              </span>
                            )}
                          </div>
                        )}
                        <div className="flex items-center gap-2 mt-1.5">
                          <div
                            className="inline-flex items-center rounded-lg border overflow-hidden"
                            style={{
                              borderColor: 'var(--border-strong)',
                              backgroundColor: 'var(--bg-surface)',
                            }}
                          >
                            <button
                              type="button"
                              aria-label="Disminuir cantidad"
                              onClick={() =>
                                updateCartQty(item.product.id, item.qty - 1, item.variantId)
                              }
                              className="w-9 h-9 flex items-center justify-center cursor-pointer hover:bg-black/5"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-8 text-center font-mono-num text-xs font-bold">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              aria-label="Aumentar cantidad"
                              onClick={() =>
                                updateCartQty(item.product.id, item.qty + 1, item.variantId)
                              }
                              className="w-9 h-9 flex items-center justify-center cursor-pointer hover:bg-black/5"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span
                            className="font-mono-num text-xs"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            × {formatCurrency(unitPrice, settings.currency)}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <p className="font-mono-num text-xs font-bold" style={{ color: 'var(--brand-accent)' }}>
                          {formatCurrency(unitPrice * item.qty, settings.currency)}
                        </p>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.product.id, item.variantId)}
                          aria-label={`Quitar ${item.product.name}`}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-red-600 hover:bg-red-50 cursor-pointer transition-colors"
                        >
                          <Trash className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )})}
                </div>

                {/* Gift / Note Option */}
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setIsGift((prev) => !prev)}
                    className="w-full px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-between cursor-pointer transition-colors"
                    style={
                      isGift
                        ? {
                            backgroundColor: 'var(--brand-accent-soft)',
                            borderColor: 'var(--brand-accent)',
                            color: 'var(--brand-accent-text)',
                          }
                        : {
                            backgroundColor: 'var(--bg-subtle)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-secondary)',
                          }
                    }
                  >
                    <span className="inline-flex items-center gap-2">
                      <Gift className="w-3.5 h-3.5" />
                      <span>¿Para regalo / dedicatoria?</span>
                    </span>
                    <span className="font-mono-num text-[11px] font-semibold">
                      {isGift ? 'Sí' : 'No'}
                    </span>
                  </button>
                  {isGift && (
                    <TextInput
                      compact
                      value={giftNote}
                      onChange={(e) => setGiftNote(e.target.value)}
                      placeholder="Nota de regalo o empaque (opcional)..."
                      aria-label="Nota de regalo"
                    />
                  )}
                </div>

                {/* Totals */}
                <div
                  className="pt-3 border-t border-dashed space-y-2"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <div
                    className="flex justify-between text-xs"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <span>Subtotal</span>
                    <span className="font-mono-num">
                      {formatCurrency(subtotal, settings.currency)}
                    </span>
                  </div>

                  <div
                    className="flex items-center justify-between gap-2 text-xs"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <label htmlFor="pos-discount">Descuento</label>
                    <div className="flex items-center gap-1.5">
                      <div
                        className="inline-flex rounded-lg border p-0.5"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--bg-subtle)',
                        }}
                      >
                        {(['AMOUNT', 'PERCENT'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => {
                              setDiscountMode(m)
                              setDiscount(0)
                            }}
                            className="px-2 py-1 rounded-md text-[11px] font-mono-num font-semibold cursor-pointer transition-colors"
                            style={
                              discountMode === m
                                ? {
                                    backgroundColor: 'var(--brand-primary)',
                                    color: 'var(--brand-on-primary)',
                                  }
                                : { color: 'var(--text-muted)' }
                            }
                          >
                            {m === 'AMOUNT' ? currencySymbol : '%'}
                          </button>
                        ))}
                      </div>
                      <TextInput
                        id="pos-discount"
                        compact
                        type="number"
                        inputMode="decimal"
                        min="0"
                        max={discountMode === 'PERCENT' ? 100 : subtotal}
                        step={discountMode === 'PERCENT' ? '1' : '0.5'}
                        value={discount || ''}
                        onChange={(e) => setDiscount(Math.max(0, Number(e.target.value)))}
                        placeholder="0"
                        wrapperClassName="w-20"
                        className="text-right font-mono-num"
                      />
                    </div>
                  </div>

                  <div
                    className="flex justify-between items-baseline pt-2 border-t"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <span className="text-xs font-bold uppercase tracking-wide">Total</span>
                    <span className="font-mono-num text-2xl font-bold tracking-tight">
                      {formatCurrency(total, settings.currency)}
                    </span>
                  </div>
                </div>

                {/* Peruvian Color-Coded Payment Channels */}
                <div className="space-y-1.5">
                  <span
                    className="block text-[11px] font-semibold"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Medio de pago
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {PAYMENT_OPTIONS.map((opt) => {
                      const active = quickMethod === opt.id
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setQuickMethod(opt.id)}
                          className="py-2 px-1 rounded-xl border text-[11px] font-semibold cursor-pointer transition-all flex flex-col items-center gap-1 min-h-[54px] justify-center"
                          style={
                            active
                              ? {
                                  backgroundColor: opt.bgSoft,
                                  borderColor: opt.color,
                                  color: opt.color,
                                  boxShadow: `0 0 0 1px ${opt.color}`,
                                }
                              : {
                                  backgroundColor: 'var(--bg-surface)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-secondary)',
                                }
                          }
                        >
                          <PaymentBrandIcon method={opt.id} size="md" />
                          <span>{opt.label}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <Button
                  variant="accent"
                  size="lg"
                  fullWidth
                  disabled={!openSession}
                  onClick={openCheckout}
                  className="justify-between"
                >
                  <span>{openSession ? 'Cobrar ahora' : 'Caja cerrada'}</span>
                  <span className="font-mono-num flex items-center gap-2">
                    <span>{formatCurrency(total, settings.currency)}</span>
                    {openSession && (
                      <kbd className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded bg-black/20 font-normal">
                        F9
                      </kbd>
                    )}
                  </span>
                </Button>
                {!openSession && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs">
                    <span className="flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      Abre un turno para poder cobrar.
                    </span>
                    <Link
                      to="/caja"
                      className="font-semibold underline text-amber-900 hover:text-amber-700 shrink-0"
                    >
                      Abrir caja →
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Checkout Dialog */}
      <Modal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        maxWidthClass="max-w-lg"
        labelledBy="pos-checkout-title"
        noPadding
      >
        <ModalHeader
          id="pos-checkout-title"
          title="Confirmar cobro"
          subtitle={
            <span className="font-mono-num">
              {totalItems} {totalItems === 1 ? 'artículo' : 'artículos'} · Total{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                {formatCurrency(total, settings.currency)}
              </strong>
            </span>
          }
          onClose={() => setCheckoutOpen(false)}
        />

        <form onSubmit={handleConfirmSale} noValidate className="flex flex-col flex-1 min-h-0">
          <ModalBody className="space-y-5">
            {/* Payment Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Medio de pago</span>
                <button
                  type="button"
                  onClick={() => setIsMixed(!isMixed)}
                  className="text-xs font-semibold underline cursor-pointer"
                  style={{ color: 'var(--brand-accent)' }}
                >
                  {isMixed ? 'Usar un solo medio' : 'Pago mixto (ej. Yape + Efectivo)'}
                </button>
              </div>

              {!isMixed ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {PAYMENT_OPTIONS.map((opt) => {
                      const active = primaryMethod === opt.id
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPrimaryMethod(opt.id)}
                          className="py-2.5 px-1 rounded-xl border text-[11px] font-semibold cursor-pointer transition-all flex flex-col items-center gap-1"
                          style={
                            active
                              ? {
                                  backgroundColor: opt.bgSoft,
                                  borderColor: opt.color,
                                  color: opt.color,
                                  boxShadow: `0 0 0 1px ${opt.color}`,
                                }
                              : {
                                  backgroundColor: 'var(--bg-subtle)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-secondary)',
                                }
                          }
                        >
                          <PaymentBrandIcon method={opt.id} size="md" />
                          <span>{opt.label}</span>
                        </button>
                      )
                    })}
                  </div>

                  {primaryMethod === 'CASH' && (
                    <div
                      className="p-3.5 rounded-xl border space-y-2.5"
                      style={{
                        backgroundColor: '#e7f5f3',
                        borderColor: '#99d5cc',
                      }}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <label htmlFor="cash-tendered" className="text-xs font-semibold text-teal-950">
                          Efectivo recibido
                        </label>
                        <TextInput
                          id="cash-tendered"
                          compact
                          type="number"
                          inputMode="decimal"
                          step="0.1"
                          min={total}
                          value={cashTendered}
                          onChange={(e) => setCashTendered(e.target.value)}
                          leftAddon={currencySymbol}
                          wrapperClassName="w-32"
                          className="text-right font-mono-num font-bold"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {quickBills.map((bill) => (
                          <button
                            key={bill}
                            type="button"
                            onClick={() => setCashTendered(bill.toFixed(2))}
                            className="px-2.5 py-1 rounded-lg border bg-white border-teal-700/25 font-mono-num text-[11px] font-medium cursor-pointer hover:bg-teal-50"
                          >
                            {bill === total ? 'Exacto' : formatCurrency(bill, settings.currency)}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-teal-700/20 text-xs">
                        <span className="font-medium text-teal-900">Vuelto a entregar</span>
                        <span className="font-mono-num text-sm font-bold text-teal-950">
                          {formatCurrency(changeDue, settings.currency)}
                        </span>
                      </div>
                    </div>
                  )}

                  {(primaryMethod === 'YAPE' ||
                    primaryMethod === 'PLIN' ||
                    primaryMethod === 'TRANSFER') && (
                    <FormField id="op-ref" label="N.º de operación" optional>
                      {(a11y) => (
                        <TextInput
                          {...a11y}
                          compact
                          inputMode="numeric"
                          value={primaryRef}
                          onChange={(e) => setPrimaryRef(e.target.value)}
                          placeholder="Ej. 482910"
                          className="font-mono-num"
                        />
                      )}
                    </FormField>
                  )}
                </div>
              ) : (
                <div
                  className="space-y-2.5 p-3.5 rounded-xl border"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-subtle)',
                  }}
                >
                  {mixedRows.map((row, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <SelectInput
                        compact
                        aria-label={`Método de pago ${idx + 1}`}
                        value={row.method}
                        onChange={(e) => {
                          const next = [...mixedRows]
                          next[idx].method = e.target.value as SinglePaymentMethod
                          setMixedRows(next)
                        }}
                        className="flex-1"
                      >
                        {PAYMENT_OPTIONS.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.label}
                          </option>
                        ))}
                      </SelectInput>
                      <TextInput
                        compact
                        aria-label={`Monto ${idx + 1}`}
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0"
                        value={row.amount || ''}
                        onChange={(e) => {
                          const next = [...mixedRows]
                          next[idx].amount = Number(e.target.value)
                          setMixedRows(next)
                          if (checkoutErrors.mixedBalance) {
                            setCheckoutErrors((prev) => ({ ...prev, mixedBalance: undefined }))
                          }
                        }}
                        leftAddon={currencySymbol}
                        wrapperClassName="w-28 sm:w-32 shrink-0"
                        className="font-mono-num font-semibold text-right"
                      />
                      {mixedRows.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setMixedRows(mixedRows.filter((_, i) => i !== idx))}
                          aria-label={`Quitar medio ${idx + 1}`}
                          className="p-2 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                  {(() => {
                    const mixedSum = mixedRows.reduce((acc, r) => acc + (r.amount || 0), 0)
                    const diff = Number((total - mixedSum).toFixed(2))
                    return (
                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => setMixedRows([...mixedRows, { method: 'CARD', amount: Math.max(0, diff) }])}
                          className="text-xs font-semibold underline cursor-pointer"
                          style={{ color: 'var(--brand-accent)' }}
                        >
                          + Añadir otro medio
                        </button>
                        <span
                          className={cn(
                            'font-mono-num text-[11px] font-semibold',
                            Math.abs(diff) <= 0.05 ? 'text-emerald-700' : 'text-amber-700'
                          )}
                        >
                          {Math.abs(diff) <= 0.05
                            ? 'Cubierto exacto'
                            : diff > 0
                              ? `Falta: ${formatCurrency(diff, settings.currency)}`
                              : `Excede: ${formatCurrency(Math.abs(diff), settings.currency)}`}
                        </span>
                      </div>
                    )
                  })()}
                  {checkoutErrors.mixedBalance && (
                    <p role="alert" className="text-[11px] font-medium text-red-700">
                      {checkoutErrors.mixedBalance}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Document Type */}
            <div
              className="space-y-2.5 pt-3 border-t"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span className="block text-xs font-semibold">Comprobante</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    { id: 'INTERNAL', label: 'Nota de venta', sub: 'Control interno' },
                    { id: 'BOLETA', label: 'Boleta', sub: `Serie ${settings.boletaSerie}` },
                    { id: 'FACTURA', label: 'Factura', sub: `Serie ${settings.facturaSerie}` },
                  ] as const
                ).map((opt) => {
                  const active = docType === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setDocType(opt.id)
                        setCheckoutErrors((prev) => ({
                          ...prev,
                          customerName: undefined,
                          customerDocNumber: undefined,
                        }))
                      }}
                      className="p-3 rounded-xl border text-left cursor-pointer transition-colors"
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--brand-accent-soft)',
                              borderColor: 'var(--brand-accent)',
                              color: 'var(--brand-accent-text)',
                            }
                          : {
                              backgroundColor: 'var(--bg-subtle)',
                              borderColor: 'var(--border-subtle)',
                            }
                      }
                    >
                      <p className="text-xs font-semibold leading-tight">{opt.label}</p>
                      <p className="font-mono-num text-[10px] mt-0.5 opacity-80">{opt.sub}</p>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Customer Info */}
            {customers.length > 0 && (
              <FormField id="pos-customer-picker" label="Cliente registrado" optional>
                {(a11y) => (
                  <SelectInput
                    {...a11y}
                    compact
                    value=""
                    onChange={(e) => {
                      const selected = customers.find((c) => c.id === e.target.value)
                      if (!selected) return
                      setCustomerName(selected.name)
                      setCustomerDocNumber(selected.docNumber || '')
                      setCustomerPhone(selected.phone || '')
                      if (selected.docType === '6') {
                        setDocType('FACTURA')
                      }
                      setCheckoutErrors((prev) => ({
                        ...prev,
                        customerName: undefined,
                        customerDocNumber: undefined,
                      }))
                    }}
                  >
                    <option value="">— Seleccionar cliente del directorio —</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.docNumber ? ` (${c.docNumber})` : ''}
                      </option>
                    ))}
                  </SelectInput>
                )}
              </FormField>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField
                id="cust-name"
                label={docType === 'FACTURA' ? 'Razón social' : 'Cliente'}
                required={docType === 'FACTURA'}
                error={checkoutErrors.customerName}
              >
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    compact
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value)
                      if (checkoutErrors.customerName) {
                        setCheckoutErrors((prev) => ({ ...prev, customerName: undefined }))
                      }
                    }}
                    placeholder={docType === 'FACTURA' ? 'Empresa S.A.C.' : 'Cliente Varios'}
                  />
                )}
              </FormField>

              {docType !== 'INTERNAL' ? (
                <FormField
                  id="cust-doc"
                  label={docType === 'FACTURA' ? 'RUC (11 dígitos)' : 'DNI'}
                  required={docType === 'FACTURA'}
                  optional={docType === 'BOLETA'}
                  error={checkoutErrors.customerDocNumber}
                >
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      compact
                      inputMode="numeric"
                      maxLength={docType === 'FACTURA' ? 11 : 8}
                      value={customerDocNumber}
                      onChange={(e) => {
                        setCustomerDocNumber(e.target.value.replace(/\D/g, ''))
                        if (checkoutErrors.customerDocNumber) {
                          setCheckoutErrors((prev) => ({ ...prev, customerDocNumber: undefined }))
                        }
                      }}
                      placeholder={docType === 'FACTURA' ? '20600000001' : '8 dígitos'}
                      className="font-mono-num"
                    />
                  )}
                </FormField>
              ) : (
                <FormField id="cust-phone" label="Celular WhatsApp" optional>
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      compact
                      type="tel"
                      inputMode="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="999 888 777"
                      className="font-mono-num"
                    />
                  )}
                </FormField>
              )}
            </div>

          </ModalBody>

          <ModalFooter>
            <Button type="button" variant="secondary" size="md" onClick={() => setCheckoutOpen(false)}>
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="accent"
              size="md"
              loading={processing}
            >
              {processing
                ? 'Procesando...'
                : docType === 'INTERNAL'
                  ? `Registrar cobro · ${formatCurrency(total, settings.currency)}`
                  : `Emitir ${docType.toLowerCase()} · ${formatCurrency(total, settings.currency)}`}
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* Completed Sale Voucher Preview */}
      <SaleReceiptModal
        sale={completedSale}
        onClose={() => setCompletedSale(null)}
        labelledBy="pos-voucher-title"
        primaryAction={
          <Button
            variant="primary"
            size="md"
            fullWidth
            onClick={() => setCompletedSale(null)}
          >
            Siguiente venta
          </Button>
        }
      />

      {/* Variant Picker Modal */}
      <Modal
        open={Boolean(variantPickerProduct)}
        onClose={() => setVariantPickerProduct(null)}
        maxWidthClass="max-w-md"
        labelledBy="pos-variant-picker-title"
        noPadding
      >
        {variantPickerProduct && (
          <>
            <ModalHeader
              id="pos-variant-picker-title"
              title="Elegir variante"
              subtitle={variantPickerProduct.name}
              onClose={() => setVariantPickerProduct(null)}
              closeLabel="Cerrar selector de variantes"
            />
            <ModalBody>
              <div className="space-y-2">
              {(variantPickerProduct.variants || []).map((v) => {
                const variantPrice = getEffectiveUnitPrice(variantPickerProduct, 1, v.id)
                const out = v.stock <= 0
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={out}
                    onClick={() => {
                      addToCart(variantPickerProduct, v.id)
                      setVariantPickerProduct(null)
                    }}
                    className={cn(
                      'w-full p-3 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors',
                      out ? 'opacity-45 cursor-not-allowed' : 'hover:bg-black/[0.03] cursor-pointer'
                    )}
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{v.name}</p>
                      <p className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        SKU: {v.sku} · Stock: {v.stock}
                      </p>
                    </div>
                    <span className="font-mono-num text-xs font-bold shrink-0">
                      {formatCurrency(variantPrice, settings.currency)}
                    </span>
                  </button>
                )
              })}
              </div>
            </ModalBody>
          </>
        )}
      </Modal>

      {/* Mobile / Tablet Sticky Checkout Bar */}
      {cart.length > 0 && !checkoutOpen && !completedSale && (
        <div className="xl:hidden fixed bottom-3 inset-x-3 z-30">
          <div
            className="rounded-[6px] px-4 py-3 border flex items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--brand-primary)',
              borderColor: 'var(--brand-primary)',
              color: '#ffffff',
              boxShadow: 'var(--shadow-elevated)',
            }}
          >
            <div>
              <p className="text-xs text-white/75">
                {totalItems} {totalItems === 1 ? 'artículo' : 'artículos'}
              </p>
              <p className="font-mono-num text-lg font-bold leading-tight">
                {formatCurrency(total, settings.currency)}
              </p>
            </div>
            {openSession ? (
              <Button variant="accent" size="md" onClick={openCheckout}>
                Cobrar ahora
              </Button>
            ) : (
              <Link
                to="/caja"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-[13px] font-semibold bg-amber-500 text-amber-950 hover:bg-amber-400 transition-colors shrink-0"
              >
                <Lock className="w-3.5 h-3.5" />
                Abrir caja
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
