import { isSupabaseConfigured, supabase } from '@/lib/supabase'
import type {
  CashSession,
  Customer,
  Expense,
  InventoryCount,
  Layaway,
  Product,
  PurchaseOrder,
  ReturnRecord,
  Sale,
  SaleItem,
  StockMovement,
  StoreSettings,
  Supplier,
} from '@/store/useBoutiqueStore'

export function generateUuid(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

async function getAuthenticatedUid(): Promise<string | null> {
  if (!isSupabaseConfigured) return null
  const { data } = await supabase.auth.getSession()
  return data.session?.user?.id ?? null
}

// ============================================================================
// Mappers: Postgres (snake_case) -> Store (camelCase)
// ============================================================================

function mapSettingsFromRow(row: Record<string, unknown>, fallback: StoreSettings): StoreSettings {
  return {
    ...fallback,
    storeName: (row.store_name as string) || fallback.storeName,
    subtitle: (row.subtitle as string) ?? fallback.subtitle,
    ruc: (row.ruc as string) ?? fallback.ruc,
    razonSocial: (row.razon_social as string) ?? fallback.razonSocial,
    address: (row.address as string) ?? fallback.address,
    phone: (row.phone as string) ?? fallback.phone,
    logoUrl: (row.logo_url as string) ?? fallback.logoUrl,
    palette: ((row.palette as string) === 'soft-rose' ? 'soft-rose' : 'luxury-gold'),
    currency: ((row.currency as string) === 'USD' ? 'USD' : 'PEN'),
    invoicingApiUrl: (row.invoicing_api_url as string) ?? '',
    invoicingApiKey: (row.invoicing_api_key as string) ?? '',
    boletaSerie: (row.boleta_serie as string) || 'B001',
    facturaSerie: (row.factura_serie as string) || 'F001',
    nextBoletaNumber: Number(row.next_boleta_number ?? 1),
    nextFacturaNumber: Number(row.next_factura_number ?? 1),
    categories: Array.isArray(row.categories) && row.categories.length > 0
      ? (row.categories as string[])
      : fallback.categories,
    dailyGoal: row.daily_goal !== null && row.daily_goal !== undefined ? Number(row.daily_goal) : fallback.dailyGoal,
    componentStyles:
      row.component_styles && typeof row.component_styles === 'object'
        ? { ...fallback.componentStyles, ...(row.component_styles as Record<string, unknown>) }
        : fallback.componentStyles,
    publicCatalogEnabled: Boolean(row.public_catalog_enabled ?? fallback.publicCatalogEnabled ?? false),
    publicSlug: (row.public_slug as string) ?? fallback.publicSlug ?? 'joyeria-miryan',
    publicWhatsapp: (row.public_whatsapp as string) ?? fallback.publicWhatsapp ?? '',
    catalogShowStock: Boolean(row.catalog_show_stock ?? fallback.catalogShowStock ?? true),
    catalogShowWholesale: Boolean(row.catalog_show_wholesale ?? fallback.catalogShowWholesale ?? false),
  }
}

function mapProductFromRow(row: Record<string, unknown>): Product {
  return {
    id: String(row.id),
    sku: String(row.sku || ''),
    barcode: (row.barcode as string) || undefined,
    name: String(row.name || ''),
    brand: (row.brand as string) || undefined,
    description: (row.description as string) || undefined,
    category: String(row.category || 'Bisutería'),
    presentation: String(row.presentation || 'Unidad'),
    material: (row.material as string) || undefined,
    color: (row.color as string) || undefined,
    sizeOrMeasure: (row.size_or_measure as string) || undefined,
    price: Number(row.price ?? 0),
    promoPrice: row.promo_price !== null && row.promo_price !== undefined ? Number(row.promo_price) : undefined,
    wholesalePrice:
      row.wholesale_price !== null && row.wholesale_price !== undefined ? Number(row.wholesale_price) : undefined,
    wholesaleMinQty:
      row.wholesale_min_qty !== null && row.wholesale_min_qty !== undefined
        ? Number(row.wholesale_min_qty)
        : undefined,
    taxType: (row.tax_type as Product['taxType']) || 'GRAVADO',
    cost: Number(row.cost ?? 0),
    stock: Number(row.stock ?? 0),
    minStock: Number(row.min_stock ?? 3),
    maxStock: row.max_stock !== null && row.max_stock !== undefined ? Number(row.max_stock) : undefined,
    supplier: (row.supplier as string) || undefined,
    location: (row.location as string) || undefined,
    variants: Array.isArray(row.variants) && row.variants.length > 0 ? (row.variants as Product['variants']) : undefined,
    imageUrl: String(row.image_url || ''),
    active: Boolean(row.active ?? true),
    createdAt: String(row.created_at || new Date().toISOString()),
  }
}

function mapProductToRow(p: Product, ownerId: string) {
  return {
    id: p.id,
    owner_id: ownerId,
    sku: p.sku,
    barcode: p.barcode || '',
    name: p.name,
    brand: p.brand || '',
    description: p.description || '',
    category: p.category,
    presentation: p.presentation,
    material: p.material || '',
    color: p.color || '',
    size_or_measure: p.sizeOrMeasure || '',
    price: p.price,
    promo_price: p.promoPrice ?? null,
    wholesale_price: p.wholesalePrice ?? null,
    wholesale_min_qty: p.wholesaleMinQty ?? null,
    tax_type: p.taxType || 'GRAVADO',
    cost: p.cost,
    stock: p.stock,
    min_stock: p.minStock,
    max_stock: p.maxStock ?? null,
    supplier: p.supplier || '',
    location: p.location || '',
    variants: p.variants ?? [],
    image_url: p.imageUrl || '',
    active: p.active,
    created_at: p.createdAt,
    updated_at: new Date().toISOString(),
  }
}

function mapCustomerFromRow(row: Record<string, unknown>): Customer {
  return {
    id: String(row.id),
    name: String(row.name || ''),
    docType: ((row.doc_type as string) || '1') as Customer['docType'],
    docNumber: String(row.doc_number || ''),
    phone: (row.phone as string) || undefined,
    email: (row.email as string) || undefined,
    address: (row.address as string) || undefined,
    segment: ((row.segment as string) || 'RETAIL') as Customer['segment'],
    notes: (row.notes as string) || undefined,
    createdAt: String(row.created_at || new Date().toISOString()),
  }
}

function mapSaleFromRow(row: Record<string, unknown>, itemsBySale: Map<string, SaleItem[]>): Sale {
  const id = String(row.id)
  return {
    id,
    saleNumber: String(row.sale_number || ''),
    customerName: String(row.customer_name || 'Cliente Varios'),
    customerDocType: ((row.customer_doc_type as string) || '0') as Sale['customerDocType'],
    customerDocNumber: String(row.customer_doc_number || ''),
    customerPhone: (row.customer_phone as string) || undefined,
    items: itemsBySale.get(id) || [],
    subtotal: Number(row.subtotal ?? 0),
    discount: Number(row.discount ?? 0),
    total: Number(row.total ?? 0),
    paymentMethod: String(row.payment_method || 'YAPE') as Sale['paymentMethod'],
    paymentBreakdown: Array.isArray(row.payment_breakdown) ? (row.payment_breakdown as Sale['paymentBreakdown']) : [],
    documentType: String(row.document_type || 'INTERNAL') as Sale['documentType'],
    fiscalSeriesNumber: (row.fiscal_series_number as string) || undefined,
    fiscalStatus: ((row.fiscal_status as string) || 'NONE') as Sale['fiscalStatus'],
    fiscalHash: (row.fiscal_hash as string) || undefined,
    fiscalQr: (row.fiscal_qr as string) || undefined,
    layawayId: (row.layaway_id as string) || undefined,
    notes: (row.notes as string) || undefined,
    createdAt: String(row.created_at || new Date().toISOString()),
  }
}

// ============================================================================
// Hydration: Cargar todo desde Supabase
// ============================================================================

export async function fetchAllFromSupabase(fallbackSettings: StoreSettings) {
  const uid = await getAuthenticatedUid()
  if (!uid) return null

  const [
    settingsRes,
    productsRes,
    customersRes,
    salesRes,
    saleItemsRes,
    sessionsRes,
    expensesRes,
    layawaysRes,
    suppliersRes,
    purchasesRes,
    movementsRes,
    countsRes,
    returnsRes,
  ] = await Promise.all([
    supabase.from('store_settings').select('*').eq('owner_id', uid).maybeSingle(),
    supabase.from('products').select('*').eq('owner_id', uid).order('created_at', { ascending: false }),
    supabase.from('customers').select('*').eq('owner_id', uid).order('created_at', { ascending: false }),
    supabase.from('sales').select('*').eq('owner_id', uid).order('created_at', { ascending: false }),
    supabase.from('sale_items').select('*').eq('owner_id', uid),
    supabase.from('cash_sessions').select('*').eq('owner_id', uid).order('opened_at', { ascending: false }),
    supabase.from('expenses').select('*').eq('owner_id', uid).order('created_at', { ascending: false }),
    supabase.from('layaways').select('*').eq('owner_id', uid).order('created_at', { ascending: false }),
    supabase.from('suppliers').select('*').eq('owner_id', uid).order('created_at', { ascending: false }),
    supabase.from('purchase_orders').select('*').eq('owner_id', uid).order('created_at', { ascending: false }),
    supabase.from('stock_movements').select('*').eq('owner_id', uid).order('created_at', { ascending: false }),
    supabase.from('inventory_counts').select('*').eq('owner_id', uid).order('created_at', { ascending: false }),
    supabase.from('sale_returns').select('*').eq('owner_id', uid).order('created_at', { ascending: false }),
  ])

  const itemsBySale = new Map<string, SaleItem[]>()
  for (const row of (saleItemsRes.data || []) as Record<string, unknown>[]) {
    const saleId = String(row.sale_id)
    const list = itemsBySale.get(saleId) || []
    list.push({
      productId: String(row.product_id || ''),
      variantId: (row.variant_id as string) || undefined,
      productName: String(row.product_name || ''),
      variantLabel: String(row.variant_label || ''),
      qty: Number(row.qty ?? 1),
      unitPrice: Number(row.unit_price ?? 0),
      total: Number(row.total ?? 0),
    })
    itemsBySale.set(saleId, list)
  }

  let settings = fallbackSettings
  if (settingsRes.data) {
    settings = mapSettingsFromRow(settingsRes.data as Record<string, unknown>, fallbackSettings)
  } else {
    // Crear fila inicial de settings para el usuario autenticado
    await syncSettingsToDb(fallbackSettings)
  }

  const cashSessions: CashSession[] = ((sessionsRes.data || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    openedAt: String(r.opened_at),
    closedAt: (r.closed_at as string) || undefined,
    openingCash: Number(r.opening_cash ?? 0),
    declaredCash: r.declared_cash !== null && r.declared_cash !== undefined ? Number(r.declared_cash) : undefined,
    expectedCash: r.expected_cash !== null && r.expected_cash !== undefined ? Number(r.expected_cash) : undefined,
    difference: r.difference !== null && r.difference !== undefined ? Number(r.difference) : undefined,
    totalSales: r.total_sales !== null && r.total_sales !== undefined ? Number(r.total_sales) : undefined,
    status: (r.status as CashSession['status']) || 'OPEN',
    notes: (r.notes as string) || undefined,
  }))

  const expenses: Expense[] = ((expensesRes.data || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    sessionId: String(r.session_id || 'general'),
    description: String(r.description || ''),
    amount: Number(r.amount ?? 0),
    paymentMethod: (r.payment_method as Expense['paymentMethod']) || 'CASH',
    createdAt: String(r.created_at),
  }))

  const layaways: Layaway[] = ((layawaysRes.data || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    code: String(r.code || ''),
    customerName: String(r.customer_name || ''),
    customerDocType: ((r.customer_doc_type as string) || '1') as Layaway['customerDocType'],
    customerDocNumber: String(r.customer_doc_number || ''),
    customerPhone: (r.customer_phone as string) || undefined,
    items: Array.isArray(r.items) ? (r.items as Layaway['items']) : [],
    total: Number(r.total ?? 0),
    paidAmount: Number(r.paid_amount ?? 0),
    balance: Number(r.balance ?? 0),
    payments: Array.isArray(r.payments) ? (r.payments as Layaway['payments']) : [],
    dueDate: String(r.due_date || ''),
    status: (r.status as Layaway['status']) || 'ACTIVE',
    saleId: (r.sale_id as string) || undefined,
    saleNumber: (r.sale_number as string) || undefined,
    notes: (r.notes as string) || undefined,
    createdAt: String(r.created_at),
  }))

  const suppliers: Supplier[] = ((suppliersRes.data || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    name: String(r.name || ''),
    ruc: (r.ruc as string) || undefined,
    contactName: (r.contact_name as string) || undefined,
    phone: (r.phone as string) || undefined,
    email: (r.email as string) || undefined,
    category: (r.category as string) || undefined,
    notes: (r.notes as string) || undefined,
    createdAt: String(r.created_at),
  }))

  const purchaseOrders: PurchaseOrder[] = ((purchasesRes.data || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    purchaseNumber: String(r.purchase_number || ''),
    supplierId: String(r.supplier_id || ''),
    supplierName: String(r.supplier_name || ''),
    documentType: (r.document_type as PurchaseOrder['documentType']) || 'FACTURA',
    documentNumber: String(r.document_number || ''),
    items: Array.isArray(r.items) ? (r.items as PurchaseOrder['items']) : [],
    total: Number(r.total ?? 0),
    paymentStatus: (r.payment_status as PurchaseOrder['paymentStatus']) || 'PAID',
    paymentMethod: (r.payment_method as PurchaseOrder['paymentMethod']) || undefined,
    notes: (r.notes as string) || undefined,
    createdAt: String(r.created_at),
  }))

  const stockMovements: StockMovement[] = ((movementsRes.data || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    productId: String(r.product_id || ''),
    productName: String(r.product_name || ''),
    sku: String(r.sku || ''),
    variantId: (r.variant_id as string) || undefined,
    variantLabel: (r.variant_label as string) || undefined,
    type: r.type as StockMovement['type'],
    quantityChange: Number(r.quantity_change ?? 0),
    previousStock: Number(r.previous_stock ?? 0),
    newStock: Number(r.new_stock ?? 0),
    reference: (r.reference as string) || undefined,
    reason: (r.reason as string) || undefined,
    createdAt: String(r.created_at),
  }))

  const inventoryCounts: InventoryCount[] = ((countsRes.data || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    code: String(r.code || ''),
    items: Array.isArray(r.items) ? (r.items as InventoryCount['items']) : [],
    totalChecked: Number(r.total_checked ?? 0),
    totalDiscrepancies: Number(r.total_discrepancies ?? 0),
    notes: (r.notes as string) || undefined,
    createdAt: String(r.created_at),
  }))

  const returnRecords: ReturnRecord[] = ((returnsRes.data || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    returnNumber: String(r.return_number || ''),
    saleId: String(r.sale_id || ''),
    saleNumber: String(r.sale_number || ''),
    originalFiscalSeries: (r.original_fiscal_series as string) || undefined,
    customerName: String(r.customer_name || ''),
    customerDocType: ((r.customer_doc_type as string) || '0') as ReturnRecord['customerDocType'],
    customerDocNumber: String(r.customer_doc_number || ''),
    items: Array.isArray(r.items) ? (r.items as ReturnRecord['items']) : [],
    totalAmount: Number(r.total_amount ?? 0),
    resolution: r.resolution as ReturnRecord['resolution'],
    refundMethod: (r.refund_method as ReturnRecord['refundMethod']) || undefined,
    creditNoteSeries: (r.credit_note_series as string) || undefined,
    creditNoteHash: (r.credit_note_hash as string) || undefined,
    creditNoteQr: (r.credit_note_qr as string) || undefined,
    storeVoucherCode: (r.store_voucher_code as string) || undefined,
    reason: String(r.reason || ''),
    createdAt: String(r.created_at),
  }))

  return {
    settings,
    products: ((productsRes.data || []) as Record<string, unknown>[]).map(mapProductFromRow),
    customers: ((customersRes.data || []) as Record<string, unknown>[]).map(mapCustomerFromRow),
    sales: ((salesRes.data || []) as Record<string, unknown>[]).map((r) => mapSaleFromRow(r, itemsBySale)),
    cashSessions,
    expenses,
    layaways,
    suppliers,
    purchaseOrders,
    stockMovements,
    inventoryCounts,
    returnRecords,
  }
}

// ============================================================================
// Mutaciones individuales hacia Supabase
// ============================================================================

export async function syncSettingsToDb(s: StoreSettings) {
  const uid = await getAuthenticatedUid()
  if (!uid) return
  const { error } = await supabase.from('store_settings').upsert(
    {
      owner_id: uid,
      store_name: s.storeName,
      subtitle: s.subtitle,
      ruc: s.ruc,
      razon_social: s.razonSocial,
      address: s.address,
      phone: s.phone,
      logo_url: s.logoUrl,
      palette: s.palette,
      currency: s.currency,
      invoicing_api_url: s.invoicingApiUrl,
      invoicing_api_key: s.invoicingApiKey,
      boleta_serie: s.boletaSerie,
      factura_serie: s.facturaSerie,
      next_boleta_number: s.nextBoletaNumber,
      next_factura_number: s.nextFacturaNumber,
      categories: s.categories,
      daily_goal: s.dailyGoal ?? 600,
      component_styles: s.componentStyles ?? {},
      public_catalog_enabled: s.publicCatalogEnabled ?? false,
      public_slug: s.publicSlug ?? 'joyeria-miryan',
      public_whatsapp: s.publicWhatsapp ?? '',
      catalog_show_stock: s.catalogShowStock ?? true,
      catalog_show_wholesale: s.catalogShowWholesale ?? false,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'owner_id' }
  )
  if (error) console.error('[Supabase] Error syncSettingsToDb:', error.message)
}

export async function allocateFiscalCorrelativoRpc(docType: 'BOLETA' | 'FACTURA'): Promise<number | null> {
  const uid = await getAuthenticatedUid()
  if (!uid) return null
  const { data, error } = await supabase.rpc('next_fiscal_correlativo', { p_doc_type: docType })
  if (error) {
    console.error('[Supabase] Error next_fiscal_correlativo:', error.message)
    return null
  }
  return typeof data === 'number' ? data : null
}

export async function upsertProductToDb(p: Product) {
  const uid = await getAuthenticatedUid()
  if (!uid) return
  const { error } = await supabase.from('products').upsert(mapProductToRow(p, uid))
  if (error) console.error('[Supabase] Error upsertProductToDb:', error.message)
}

export async function upsertProductsBatchToDb(products: Product[]) {
  const uid = await getAuthenticatedUid()
  if (!uid || products.length === 0) return
  const { error } = await supabase.from('products').upsert(products.map((p) => mapProductToRow(p, uid)))
  if (error) console.error('[Supabase] Error upsertProductsBatchToDb:', error.message)
}

export async function deleteProductFromDb(id: string) {
  const uid = await getAuthenticatedUid()
  if (!uid) return
  const { error } = await supabase.from('products').delete().eq('id', id).eq('owner_id', uid)
  if (error) console.error('[Supabase] Error deleteProductFromDb:', error.message)
}

export async function upsertCustomerToDb(c: Customer) {
  const uid = await getAuthenticatedUid()
  if (!uid) return
  const { error } = await supabase.from('customers').upsert({
    id: c.id,
    owner_id: uid,
    name: c.name,
    doc_type: c.docType,
    doc_number: c.docNumber,
    phone: c.phone || '',
    email: c.email || '',
    address: c.address || '',
    segment: c.segment,
    notes: c.notes || '',
    created_at: c.createdAt,
  })
  if (error) console.error('[Supabase] Error upsertCustomerToDb:', error.message)
}

export async function deleteCustomerFromDb(id: string) {
  const uid = await getAuthenticatedUid()
  if (!uid) return
  const { error } = await supabase.from('customers').delete().eq('id', id).eq('owner_id', uid)
  if (error) console.error('[Supabase] Error deleteCustomerFromDb:', error.message)
}

export async function insertSaleToDb(sale: Sale) {
  const uid = await getAuthenticatedUid()
  if (!uid) return
  const { error: saleErr } = await supabase.from('sales').insert({
    id: sale.id,
    owner_id: uid,
    sale_number: sale.saleNumber,
    customer_name: sale.customerName,
    customer_doc_type: sale.customerDocType,
    customer_doc_number: sale.customerDocNumber,
    customer_phone: sale.customerPhone || '',
    subtotal: sale.subtotal,
    discount: sale.discount,
    total: sale.total,
    payment_method: sale.paymentMethod,
    payment_breakdown: sale.paymentBreakdown,
    document_type: sale.documentType,
    fiscal_series_number: sale.fiscalSeriesNumber || '',
    fiscal_status: sale.fiscalStatus,
    fiscal_hash: sale.fiscalHash || '',
    fiscal_qr: sale.fiscalQr || '',
    layaway_id: sale.layawayId || null,
    notes: sale.notes || '',
    created_at: sale.createdAt,
  })
  if (saleErr) {
    console.error('[Supabase] Error insertSaleToDb:', saleErr.message)
    return
  }

  if (sale.items.length > 0) {
    const { error: itemsErr } = await supabase.from('sale_items').insert(
      sale.items.map((item) => ({
        owner_id: uid,
        sale_id: sale.id,
        product_id: item.productId || null,
        variant_id: item.variantId || null,
        product_name: item.productName,
        variant_label: item.variantLabel || '',
        qty: item.qty,
        unit_price: item.unitPrice,
        total: item.total,
      }))
    )
    if (itemsErr) console.error('[Supabase] Error insertSaleItems:', itemsErr.message)
  }
}

export async function updateSaleFiscalInDb(sale: Sale) {
  const uid = await getAuthenticatedUid()
  if (!uid) return
  const { error } = await supabase
    .from('sales')
    .update({
      customer_name: sale.customerName,
      customer_doc_type: sale.customerDocType,
      customer_doc_number: sale.customerDocNumber,
      document_type: sale.documentType,
      fiscal_series_number: sale.fiscalSeriesNumber || '',
      fiscal_status: sale.fiscalStatus,
      fiscal_hash: sale.fiscalHash || '',
      fiscal_qr: sale.fiscalQr || '',
    })
    .eq('id', sale.id)
    .eq('owner_id', uid)
  if (error) console.error('[Supabase] Error updateSaleFiscalInDb:', error.message)
}

export async function upsertCashSessionToDb(s: CashSession) {
  const uid = await getAuthenticatedUid()
  if (!uid) return
  const { error } = await supabase.from('cash_sessions').upsert({
    id: s.id,
    owner_id: uid,
    opened_at: s.openedAt,
    closed_at: s.closedAt || null,
    opening_cash: s.openingCash,
    declared_cash: s.declaredCash ?? null,
    expected_cash: s.expectedCash ?? null,
    difference: s.difference ?? null,
    total_sales: s.totalSales ?? null,
    status: s.status,
    notes: s.notes || '',
  })
  if (error) console.error('[Supabase] Error upsertCashSessionToDb:', error.message)
}

export async function insertExpenseToDb(e: Expense, hasRealSessionId: boolean) {
  const uid = await getAuthenticatedUid()
  if (!uid) return
  const { error } = await supabase.from('expenses').insert({
    id: e.id,
    owner_id: uid,
    session_id: hasRealSessionId ? e.sessionId : null,
    description: e.description,
    amount: e.amount,
    payment_method: e.paymentMethod,
    created_at: e.createdAt,
  })
  if (error) console.error('[Supabase] Error insertExpenseToDb:', error.message)
}

export async function deleteExpenseFromDb(id: string) {
  const uid = await getAuthenticatedUid()
  if (!uid) return
  const { error } = await supabase.from('expenses').delete().eq('id', id).eq('owner_id', uid)
  if (error) console.error('[Supabase] Error deleteExpenseFromDb:', error.message)
}

export async function upsertLayawayToDb(l: Layaway) {
  const uid = await getAuthenticatedUid()
  if (!uid) return
  const { error } = await supabase.from('layaways').upsert({
    id: l.id,
    owner_id: uid,
    code: l.code,
    customer_name: l.customerName,
    customer_doc_type: l.customerDocType,
    customer_doc_number: l.customerDocNumber,
    customer_phone: l.customerPhone || '',
    items: l.items,
    total: l.total,
    paid_amount: l.paidAmount,
    balance: l.balance,
    payments: l.payments,
    due_date: l.dueDate,
    status: l.status,
    sale_id: l.saleId || null,
    sale_number: l.saleNumber || '',
    notes: l.notes || '',
    created_at: l.createdAt,
  })
  if (error) console.error('[Supabase] Error upsertLayawayToDb:', error.message)
}

export async function upsertSupplierToDb(s: Supplier) {
  const uid = await getAuthenticatedUid()
  if (!uid) return
  const { error } = await supabase.from('suppliers').upsert({
    id: s.id,
    owner_id: uid,
    name: s.name,
    ruc: s.ruc || '',
    contact_name: s.contactName || '',
    phone: s.phone || '',
    email: s.email || '',
    category: s.category || '',
    notes: s.notes || '',
    created_at: s.createdAt,
  })
  if (error) console.error('[Supabase] Error upsertSupplierToDb:', error.message)
}

export async function deleteSupplierFromDb(id: string) {
  const uid = await getAuthenticatedUid()
  if (!uid) return
  const { error } = await supabase.from('suppliers').delete().eq('id', id).eq('owner_id', uid)
  if (error) console.error('[Supabase] Error deleteSupplierFromDb:', error.message)
}

export async function insertPurchaseOrderToDb(po: PurchaseOrder) {
  const uid = await getAuthenticatedUid()
  if (!uid) return
  const { error } = await supabase.from('purchase_orders').insert({
    id: po.id,
    owner_id: uid,
    purchase_number: po.purchaseNumber,
    supplier_id: po.supplierId || null,
    supplier_name: po.supplierName,
    document_type: po.documentType,
    document_number: po.documentNumber,
    items: po.items,
    total: po.total,
    payment_status: po.paymentStatus,
    payment_method: po.paymentMethod || null,
    notes: po.notes || '',
    created_at: po.createdAt,
  })
  if (error) console.error('[Supabase] Error insertPurchaseOrderToDb:', error.message)
}

export async function insertStockMovementsToDb(movements: StockMovement[]) {
  const uid = await getAuthenticatedUid()
  if (!uid || movements.length === 0) return
  const { error } = await supabase.from('stock_movements').insert(
    movements.map((m) => ({
      id: m.id,
      owner_id: uid,
      product_id: m.productId || null,
      product_name: m.productName,
      sku: m.sku,
      variant_id: m.variantId || null,
      variant_label: m.variantLabel || null,
      type: m.type,
      quantity_change: m.quantityChange,
      previous_stock: m.previousStock,
      new_stock: m.newStock,
      reference: m.reference || '',
      reason: m.reason || '',
      created_at: m.createdAt,
    }))
  )
  if (error) console.error('[Supabase] Error insertStockMovementsToDb:', error.message)
}

export async function insertInventoryCountToDb(cnt: InventoryCount) {
  const uid = await getAuthenticatedUid()
  if (!uid) return
  const { error } = await supabase.from('inventory_counts').insert({
    id: cnt.id,
    owner_id: uid,
    code: cnt.code,
    items: cnt.items,
    total_checked: cnt.totalChecked,
    total_discrepancies: cnt.totalDiscrepancies,
    notes: cnt.notes || '',
    created_at: cnt.createdAt,
  })
  if (error) console.error('[Supabase] Error insertInventoryCountToDb:', error.message)
}

export async function insertSaleReturnToDb(ret: ReturnRecord) {
  const uid = await getAuthenticatedUid()
  if (!uid) return
  const { error } = await supabase.from('sale_returns').insert({
    id: ret.id,
    owner_id: uid,
    return_number: ret.returnNumber,
    sale_id: ret.saleId || null,
    sale_number: ret.saleNumber,
    original_fiscal_series: ret.originalFiscalSeries || '',
    customer_name: ret.customerName,
    customer_doc_type: ret.customerDocType,
    customer_doc_number: ret.customerDocNumber,
    items: ret.items,
    total_amount: ret.totalAmount,
    resolution: ret.resolution,
    refund_method: ret.refundMethod || null,
    credit_note_series: ret.creditNoteSeries || '',
    credit_note_hash: ret.creditNoteHash || '',
    credit_note_qr: ret.creditNoteQr || '',
    store_voucher_code: ret.storeVoucherCode || '',
    reason: ret.reason,
    created_at: ret.createdAt,
  })
  if (error) console.error('[Supabase] Error insertSaleReturnToDb:', error.message)
}
