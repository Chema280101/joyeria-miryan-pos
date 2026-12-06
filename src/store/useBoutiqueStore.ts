import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import { emitirComprobanteElectronico, type FiscalDocumentType, type FiscalItem } from '@/lib/invoicingService'
import {
  allocateFiscalCorrelativoRpc,
  deleteCustomerFromDb,
  deleteExpenseFromDb,
  deleteProductFromDb,
  deleteSupplierFromDb,
  fetchAllFromSupabase,
  generateUuid,
  insertExpenseToDb,
  insertInventoryCountToDb,
  insertPurchaseOrderToDb,
  insertSaleReturnToDb,
  insertSaleToDb,
  insertStockMovementsToDb,
  syncSettingsToDb,
  updateSaleFiscalInDb,
  upsertCashSessionToDb,
  upsertCustomerToDb,
  upsertLayawayToDb,
  upsertProductsBatchToDb,
  upsertProductToDb,
  upsertSupplierToDb,
} from '@/lib/supabaseSync'

export type BoutiquePalette = 'luxury-gold' | 'soft-rose'

export interface ComponentStyleConfig {
  buttonFinish: 'architectural' | 'beveled-jewel' | 'minimal-flat'
  surfaceDepth: 'crisp-hairline' | 'elevated-showcase' | 'editorial-flat'
  radiusScale: 'sharp' | 'balanced' | 'soft'
  inputStyle: 'framed' | 'tinted' | 'underlined'
  tableStyle: 'lined' | 'zebra' | 'spacious'
  modalStyle: 'backdrop-blur' | 'dimmed' | 'glass-sheet'
  paginationStyle: 'numbers' | 'pill-bar' | 'compact-arrows'
}

export const DEFAULT_COMPONENT_STYLES: ComponentStyleConfig = {
  buttonFinish: 'beveled-jewel',
  surfaceDepth: 'elevated-showcase',
  radiusScale: 'balanced',
  inputStyle: 'framed',
  tableStyle: 'lined',
  modalStyle: 'backdrop-blur',
  paginationStyle: 'numbers',
}

export type CustomerSegment = 'RETAIL' | 'WHOLESALE' | 'VIP'

export interface Customer {
  id: string
  name: string
  docType: '0' | '1' | '6'
  docNumber: string
  phone?: string
  email?: string
  address?: string
  segment: CustomerSegment
  notes?: string
  createdAt: string
}

export type PaymentMethod = 'YAPE' | 'PLIN' | 'CASH' | 'CARD' | 'TRANSFER' | 'MIXED'
export type SinglePaymentMethod = 'YAPE' | 'PLIN' | 'CASH' | 'CARD' | 'TRANSFER'
export type SaleDocumentType = 'INTERNAL' | 'BOLETA' | 'FACTURA'

export interface SplitPayment {
  method: SinglePaymentMethod
  amount: number
  reference?: string
}

export type TaxAffectation = 'GRAVADO' | 'EXONERADO' | 'INAFECTO'

export interface ProductVariant {
  id: string
  name: string
  sku: string
  barcode?: string
  price?: number
  cost?: number
  stock: number
}

export interface Product {
  id: string
  sku: string
  barcode?: string
  name: string
  brand?: string
  description?: string
  category: string
  presentation: string
  material?: string
  color?: string
  sizeOrMeasure?: string
  price: number
  promoPrice?: number
  wholesalePrice?: number
  wholesaleMinQty?: number
  taxType?: TaxAffectation
  cost: number
  stock: number
  minStock: number
  maxStock?: number
  supplier?: string
  location?: string
  variants?: ProductVariant[]
  imageUrl: string
  active: boolean
  createdAt: string
}

export function getEffectiveUnitPrice(
  product: Product,
  qty = 1,
  variantId?: string
): number {
  const variant = variantId ? product.variants?.find((v) => v.id === variantId) : undefined
  let unitPrice =
    variant?.price && variant.price > 0
      ? variant.price
      : product.promoPrice && product.promoPrice > 0 && product.promoPrice < product.price
        ? product.promoPrice
        : product.price

  if (
    product.wholesalePrice &&
    product.wholesalePrice > 0 &&
    product.wholesaleMinQty &&
    product.wholesaleMinQty > 0 &&
    qty >= product.wholesaleMinQty
  ) {
    unitPrice = Math.min(unitPrice, product.wholesalePrice)
  }
  return unitPrice
}

export interface SaleItem {
  productId: string
  variantId?: string
  productName: string
  variantLabel: string
  qty: number
  unitPrice: number
  total: number
}

export interface Sale {
  id: string
  saleNumber: string
  customerName: string
  customerDocType: '0' | '1' | '6'
  customerDocNumber: string
  customerPhone?: string
  items: SaleItem[]
  subtotal: number
  discount: number
  total: number
  paymentMethod: PaymentMethod
  paymentBreakdown: SplitPayment[]
  documentType: SaleDocumentType
  fiscalSeriesNumber?: string
  fiscalStatus: 'NONE' | 'ACEPTADO' | 'PENDIENTE'
  fiscalHash?: string
  fiscalQr?: string
  layawayId?: string
  notes?: string
  createdAt: string
}

export interface Expense {
  id: string
  sessionId: string
  description: string
  amount: number
  paymentMethod: SinglePaymentMethod
  createdAt: string
}

export interface CashSession {
  id: string
  openedAt: string
  closedAt?: string
  openingCash: number
  declaredCash?: number
  expectedCash?: number
  difference?: number
  totalSales?: number
  status: 'OPEN' | 'CLOSED'
  notes?: string
}

export interface StoreSettings {
  storeName: string
  subtitle: string
  ruc: string
  razonSocial: string
  address: string
  phone: string
  logoUrl: string
  palette: BoutiquePalette
  currency: 'PEN' | 'USD'
  invoicingApiUrl: string
  invoicingApiKey: string
  boletaSerie: string
  facturaSerie: string
  nextBoletaNumber: number
  nextFacturaNumber: number
  categories: string[]
  dailyGoal?: number
  componentStyles?: Partial<ComponentStyleConfig>
  publicCatalogEnabled?: boolean
  publicSlug?: string
  publicWhatsapp?: string
  catalogShowStock?: boolean
  catalogShowWholesale?: boolean
}

export interface CartItem {
  product: Product
  variantId?: string
  variantName?: string
  qty: number
}

export interface HeldOrder {
  id: string
  label: string
  items: CartItem[]
  discount: number
  discountMode: 'AMOUNT' | 'PERCENT'
  isGift: boolean
  giftNote: string
  createdAt: string
}

export type LayawayStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED'

export interface LayawayItem {
  productId: string
  productName: string
  variantId?: string
  variantLabel: string
  qty: number
  unitPrice: number
  total: number
}

export interface LayawayPayment {
  id: string
  amount: number
  method: SinglePaymentMethod
  reference?: string
  notes?: string
  sessionId?: string
  createdAt: string
}

export interface Layaway {
  id: string
  code: string
  customerName: string
  customerDocType: '0' | '1' | '6'
  customerDocNumber: string
  customerPhone?: string
  items: LayawayItem[]
  total: number
  paidAmount: number
  balance: number
  payments: LayawayPayment[]
  dueDate: string
  status: LayawayStatus
  saleId?: string
  saleNumber?: string
  notes?: string
  createdAt: string
}

export interface Supplier {
  id: string
  name: string
  ruc?: string
  contactName?: string
  phone?: string
  email?: string
  category?: string
  notes?: string
  createdAt: string
}

export interface PurchaseItem {
  productId: string
  productName: string
  variantId?: string
  variantLabel?: string
  qty: number
  unitCost: number
  totalCost: number
}

export interface PurchaseOrder {
  id: string
  purchaseNumber: string
  supplierId: string
  supplierName: string
  documentType: 'FACTURA' | 'BOLETA' | 'GUIA' | 'RECIBO'
  documentNumber: string
  items: PurchaseItem[]
  total: number
  paymentStatus: 'PAID' | 'PENDING'
  paymentMethod?: SinglePaymentMethod
  notes?: string
  createdAt: string
}

export type StockMovementType =
  | 'SALE'
  | 'PURCHASE'
  | 'ADJUSTMENT'
  | 'SHRINKAGE'
  | 'LAYAWAY'
  | 'RETURN'
  | 'COUNT'

export interface StockMovement {
  id: string
  productId: string
  productName: string
  sku: string
  variantId?: string
  variantLabel?: string
  type: StockMovementType
  quantityChange: number
  previousStock: number
  newStock: number
  reference?: string
  reason?: string
  createdAt: string
}

export interface InventoryCountItem {
  productId: string
  productName: string
  sku: string
  systemStock: number
  countedStock: number
  difference: number
}

export interface InventoryCount {
  id: string
  code: string
  items: InventoryCountItem[]
  totalChecked: number
  totalDiscrepancies: number
  notes?: string
  createdAt: string
}

export type ReturnResolution = 'CREDIT_NOTE' | 'STORE_CREDIT' | 'EXCHANGE' | 'REFUND'
export type ReturnCondition = 'GOOD' | 'DAMAGED'

export interface ReturnItem {
  productId: string
  variantId?: string
  productName: string
  variantLabel?: string
  qty: number
  unitPrice: number
  total: number
  condition: ReturnCondition
}

export interface ReturnRecord {
  id: string
  returnNumber: string
  saleId: string
  saleNumber: string
  originalFiscalSeries?: string
  customerName: string
  customerDocType: '0' | '1' | '6'
  customerDocNumber: string
  items: ReturnItem[]
  totalAmount: number
  resolution: ReturnResolution
  refundMethod?: SinglePaymentMethod
  creditNoteSeries?: string
  creditNoteHash?: string
  creditNoteQr?: string
  storeVoucherCode?: string
  reason: string
  createdAt: string
}

interface BoutiqueState {
  isAuthenticated: boolean
  authMode: 'demo' | 'supabase'
  isSyncing: boolean
  userEmail: string
  settings: StoreSettings
  products: Product[]
  customers: Customer[]
  sales: Sale[]
  cashSessions: CashSession[]
  expenses: Expense[]
  layaways: Layaway[]
  suppliers: Supplier[]
  purchaseOrders: PurchaseOrder[]
  stockMovements: StockMovement[]
  inventoryCounts: InventoryCount[]
  returnRecords: ReturnRecord[]
  cart: CartItem[]
  heldOrders: HeldOrder[]
  toast: { message: string; type: 'success' | 'error' | 'info' } | null

  // Auth & Sync
  loginDemo: (email?: string) => void
  loginSupabase: (email: string, password: string) => Promise<void>
  fetchInitialData: () => Promise<void>
  logout: () => Promise<void>

  // Held Orders
  addHeldOrder: (order: Omit<HeldOrder, 'id' | 'createdAt'>) => void
  removeHeldOrder: (id: string) => void

  // Toast
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void
  clearToast: () => void

  // Settings
  updateSettings: (partial: Partial<StoreSettings>) => void

  // Products
  addProduct: (p: Omit<Product, 'id' | 'createdAt'>) => void
  updateProduct: (id: string, partial: Partial<Product>) => void
  deleteProduct: (id: string) => void
  importProducts: (params: {
    toCreate: Omit<Product, 'id' | 'createdAt'>[]
    toUpdate: { id: string; partial: Partial<Product> }[]
    newCategories?: string[]
  }) => void

  // Customers
  addCustomer: (c: Omit<Customer, 'id' | 'createdAt'>) => Customer
  updateCustomer: (id: string, partial: Partial<Customer>) => void
  deleteCustomer: (id: string) => void

  // Cart & POS
  addToCart: (product: Product, variantId?: string) => void
  updateCartQty: (productId: string, qty: number, variantId?: string) => void
  removeFromCart: (productId: string, variantId?: string) => void
  clearCart: () => void
  restoreCart: (items: CartItem[]) => void

  // Sales & Invoicing
  completeSale: (params: {
    customerName?: string
    customerDocType?: '0' | '1' | '6'
    customerDocNumber?: string
    customerPhone?: string
    discount?: number
    paymentBreakdown: SplitPayment[]
    documentType: SaleDocumentType
    notes?: string
  }) => Promise<Sale>
  upgradeSaleToFiscal: (
    saleId: string,
    documentType: 'BOLETA' | 'FACTURA',
    customer: { docType: '1' | '6'; docNumber: string; name: string }
  ) => Promise<Sale>

  // Cash Register & Expenses
  openCashSession: (openingCash: number) => void
  closeCashSession: (declaredCash: number, notes?: string) => void
  addExpense: (description: string, amount: number, paymentMethod?: SinglePaymentMethod) => void
  deleteExpense: (id: string) => void

  // Separados y Reservas (Layaways)
  createLayaway: (params: {
    customerName: string
    customerDocType?: '0' | '1' | '6'
    customerDocNumber?: string
    customerPhone?: string
    items: { productId: string; variantId?: string; qty: number; unitPrice?: number }[]
    initialDeposit: number
    depositMethod: SinglePaymentMethod
    depositReference?: string
    dueDate: string
    notes?: string
  }) => Layaway
  addLayawayPayment: (
    layawayId: string,
    payment: { amount: number; method: SinglePaymentMethod; reference?: string; notes?: string }
  ) => void
  completeLayawayToSale: (params: {
    layawayId: string
    documentType: SaleDocumentType
    finalPayment?: { amount: number; method: SinglePaymentMethod; reference?: string }
  }) => Promise<Sale>
  cancelLayaway: (layawayId: string, reason?: string) => void

  // Proveedores y Compras
  addSupplier: (s: Omit<Supplier, 'id' | 'createdAt'>) => Supplier
  updateSupplier: (id: string, partial: Partial<Supplier>) => void
  deleteSupplier: (id: string) => void
  recordPurchase: (params: {
    supplierId: string
    documentType: 'FACTURA' | 'BOLETA' | 'GUIA' | 'RECIBO'
    documentNumber: string
    items: { productId: string; variantId?: string; qty: number; unitCost: number }[]
    paymentStatus: 'PAID' | 'PENDING'
    paymentMethod?: SinglePaymentMethod
    notes?: string
  }) => PurchaseOrder

  // Kardex y Toma de Inventario
  recordStockAdjustment: (params: {
    productId: string
    variantId?: string
    type: 'ADJUSTMENT' | 'SHRINKAGE' | 'RETURN' | 'PURCHASE'
    quantityChange: number
    reason: string
    reference?: string
  }) => void
  applyInventoryCount: (params: {
    items: { productId: string; countedStock: number }[]
    notes?: string
  }) => InventoryCount

  // Cambios, Devoluciones y Notas de Crédito
  createReturnRecord: (params: {
    saleId: string
    items: {
      productId: string
      variantId?: string
      productName: string
      variantLabel?: string
      qty: number
      unitPrice: number
      condition: ReturnCondition
    }[]
    resolution: ReturnResolution
    refundMethod?: SinglePaymentMethod
    reason: string
  }) => Promise<ReturnRecord>
}

const DEFAULT_CATEGORIES = [
  'Bisutería',
  'Vasos y Copas',
  'Platos y Vajilla',
  'Sets y Regalos',
  'Otros',
]

const SEED_CUSTOMERS: Customer[] = [
  {
    id: 'cust-1',
    name: 'Camila Mendoza',
    docType: '1',
    docNumber: '45891234',
    phone: '987654321',
    email: 'camila.mendoza@gmail.com',
    segment: 'VIP',
    notes: 'Prefiere acero rose y aretes minimalistas',
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: 'cust-2',
    name: 'Valeria Quispe',
    docType: '1',
    docNumber: '72458190',
    phone: '965432189',
    segment: 'RETAIL',
    createdAt: new Date(Date.now() - 86400000 * 1).toISOString(),
  },
  {
    id: 'cust-3',
    name: 'Lucía Paredes',
    docType: '1',
    docNumber: '41209876',
    phone: '991234567',
    address: 'Av. Brasil 1420, Jesús María',
    segment: 'WHOLESALE',
    notes: 'Compra sets y docenas para reventa',
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
]

const SEED_PRODUCTS: Product[] = [
  {
    id: 'prod-1',
    sku: 'BIS-001',
    name: 'Aretes Argolla Dorada Minimal',
    category: 'Bisutería',
    presentation: 'Par',
    material: 'Acero inoxidable baño oro 18k',
    color: 'Dorado',
    sizeOrMeasure: '2.2 cm',
    price: 38,
    cost: 14,
    stock: 14,
    minStock: 4,
    imageUrl:
      'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=500&q=80',
    active: true,
    createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
  },
  {
    id: 'prod-2',
    sku: 'BIS-002',
    name: 'Collar Perla Barroca & Cadena',
    category: 'Bisutería',
    presentation: 'Unidad',
    material: 'Baño de oro + perla cultivada',
    color: 'Perla / Oro',
    sizeOrMeasure: '45 cm',
    price: 65,
    cost: 24,
    stock: 7,
    minStock: 3,
    imageUrl:
      'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=500&q=80',
    active: true,
    createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
  },
  {
    id: 'prod-3',
    sku: 'BIS-003',
    name: 'Set Pulseras Eslabón Fino',
    category: 'Bisutería',
    presentation: 'Set x3',
    material: 'Acero quirúrgico',
    color: 'Dorado',
    sizeOrMeasure: 'Ajustable',
    price: 49,
    cost: 18,
    stock: 2,
    minStock: 3,
    imageUrl:
      'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=500&q=80',
    active: true,
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
  {
    id: 'prod-4',
    sku: 'VAS-001',
    name: 'Vaso Cristal Acanalado Ámbar',
    category: 'Vasos y Copas',
    presentation: 'Set x4',
    material: 'Vidrio borosilicato',
    color: 'Ámbar',
    sizeOrMeasure: '320 ml',
    price: 88,
    cost: 42,
    stock: 9,
    minStock: 3,
    imageUrl:
      'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&w=500&q=80',
    active: true,
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: 'prod-5',
    sku: 'PLA-001',
    name: 'Plato Tendido Cerámica Artesanal',
    category: 'Platos y Vajilla',
    presentation: 'Unidad',
    material: 'Cerámica esmaltada',
    color: 'Crema Arena',
    sizeOrMeasure: '26 cm',
    price: 42,
    cost: 19,
    stock: 18,
    minStock: 6,
    imageUrl:
      'https://images.unsplash.com/photo-1610701596007-11502861dcfa?auto=format&fit=crop&w=500&q=80',
    active: true,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'prod-6',
    sku: 'SET-001',
    name: 'Caja Regalo Taza + Plato Orgánico',
    category: 'Sets y Regalos',
    presentation: 'Set x2',
    material: 'Cerámica mate',
    color: 'Marfil',
    sizeOrMeasure: '240 ml',
    price: 74,
    cost: 34,
    stock: 5,
    minStock: 2,
    imageUrl:
      'https://images.unsplash.com/photo-1517256064527-09c73fc73e38?auto=format&fit=crop&w=500&q=80',
    active: true,
    createdAt: new Date().toISOString(),
  },
]

const todayIso = (hoursAgo: number) =>
  new Date(Date.now() - hoursAgo * 3600 * 1000).toISOString()

const SEED_SALES: Sale[] = [
  {
    id: 'sale-1',
    saleNumber: 'NV-0001',
    customerName: 'Camila Mendoza',
    customerDocType: '0',
    customerDocNumber: '',
    items: [
      {
        productId: 'prod-1',
        productName: 'Aretes Argolla Dorada Minimal',
        variantLabel: 'Par · Dorado',
        qty: 1,
        unitPrice: 38,
        total: 38,
      },
      {
        productId: 'prod-2',
        productName: 'Collar Perla Barroca & Cadena',
        variantLabel: 'Unidad · Perla / Oro',
        qty: 1,
        unitPrice: 65,
        total: 65,
      },
    ],
    subtotal: 103,
    discount: 0,
    total: 103,
    paymentMethod: 'YAPE',
    paymentBreakdown: [{ method: 'YAPE', amount: 103, reference: 'OP-482910' }],
    documentType: 'INTERNAL',
    fiscalStatus: 'NONE',
    createdAt: todayIso(3),
  },
  {
    id: 'sale-2',
    saleNumber: 'NV-0002',
    customerName: 'Valeria Quispe',
    customerDocType: '1',
    customerDocNumber: '72458190',
    items: [
      {
        productId: 'prod-4',
        productName: 'Vaso Cristal Acanalado Ámbar',
        variantLabel: 'Set x4 · Ámbar',
        qty: 1,
        unitPrice: 88,
        total: 88,
      },
    ],
    subtotal: 88,
    discount: 0,
    total: 88,
    paymentMethod: 'PLIN',
    paymentBreakdown: [{ method: 'PLIN', amount: 88, reference: 'PL-99213' }],
    documentType: 'BOLETA',
    fiscalSeriesNumber: 'B001-00000001',
    fiscalStatus: 'ACEPTADO',
    fiscalHash: 'a4f9=+22c1/CPE=',
    createdAt: todayIso(2),
  },
  {
    id: 'sale-3',
    saleNumber: 'NV-0003',
    customerName: 'Cliente Varios',
    customerDocType: '0',
    customerDocNumber: '',
    items: [
      {
        productId: 'prod-5',
        productName: 'Plato Tendido Cerámica Artesanal',
        variantLabel: 'Unidad · Crema Arena',
        qty: 2,
        unitPrice: 42,
        total: 84,
      },
    ],
    subtotal: 84,
    discount: 4,
    total: 80,
    paymentMethod: 'MIXED',
    paymentBreakdown: [
      { method: 'YAPE', amount: 50 },
      { method: 'CASH', amount: 30 },
    ],
    documentType: 'INTERNAL',
    fiscalStatus: 'NONE',
    createdAt: todayIso(1),
  },
]

const SEED_SESSION: CashSession = {
  id: 'sess-1',
  openedAt: todayIso(5),
  openingCash: 150,
  status: 'OPEN',
}

const futureDate = (days: number) => {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

const SEED_SUPPLIERS: Supplier[] = [
  {
    id: 'sup-1',
    name: 'Importadora Xuping Perú S.A.C.',
    ruc: '20604512891',
    contactName: 'Marco Polo',
    phone: '987654321',
    email: 'ventas@xupingperu.pe',
    category: 'Bisutería / Acero',
    notes: 'Importador principal de acero quirúrgico y baño de oro 18k.',
    createdAt: todayIso(48),
  },
  {
    id: 'sup-2',
    name: 'Cristalería & Hogar del Sur E.I.R.L.',
    ruc: '20541298734',
    contactName: 'Rosa Huamán',
    phone: '954321876',
    email: 'pedidos@cristaleriasur.pe',
    category: 'Vasos y Vajilla',
    notes: 'Despacho en cajas de 12 y 24 unidades.',
    createdAt: todayIso(36),
  },
]

const SEED_PURCHASE_ORDERS: PurchaseOrder[] = [
  {
    id: 'po-1',
    purchaseNumber: 'OC-0001',
    supplierId: 'sup-1',
    supplierName: 'Importadora Xuping Perú S.A.C.',
    documentType: 'FACTURA',
    documentNumber: 'F001-00412',
    items: [
      {
        productId: 'prod-1',
        productName: 'Aretes Argolla Dorada Minimal',
        qty: 20,
        unitCost: 14,
        totalCost: 280,
      },
      {
        productId: 'prod-2',
        productName: 'Collar Perla Barroca & Cadena',
        qty: 12,
        unitCost: 24,
        totalCost: 288,
      },
    ],
    total: 568,
    paymentStatus: 'PAID',
    paymentMethod: 'TRANSFER',
    notes: 'Reposición semanal de vitrina principal',
    createdAt: todayIso(24),
  },
]

const SEED_LAYAWAYS: Layaway[] = [
  {
    id: 'lay-1',
    code: 'SEP-0001',
    customerName: 'Lucía Paredes',
    customerDocType: '1',
    customerDocNumber: '45891234',
    customerPhone: '991234567',
    items: [
      {
        productId: 'prod-6',
        productName: 'Caja Regalo Taza + Plato Orgánico',
        variantLabel: 'Set x 2 · Blanco Crema',
        qty: 2,
        unitPrice: 75,
        total: 150,
      },
    ],
    total: 150,
    paidAmount: 60,
    balance: 90,
    payments: [
      {
        id: 'lp-1',
        amount: 60,
        method: 'YAPE',
        reference: 'OP-88214',
        notes: 'Abono inicial',
        createdAt: todayIso(12),
      },
    ],
    dueDate: futureDate(7),
    status: 'ACTIVE',
    notes: 'Recoge el fin de semana para regalo',
    createdAt: todayIso(12),
  },
]

const SEED_STOCK_MOVEMENTS: StockMovement[] = [
  {
    id: 'mov-1',
    productId: 'prod-1',
    productName: 'Aretes Argolla Dorada Minimal',
    sku: 'JOY-AR-001',
    type: 'PURCHASE',
    quantityChange: 20,
    previousStock: 6,
    newStock: 26,
    reference: 'OC-0001',
    reason: 'Ingreso factura F001-00412',
    createdAt: todayIso(24),
  },
  {
    id: 'mov-2',
    productId: 'prod-1',
    productName: 'Aretes Argolla Dorada Minimal',
    sku: 'JOY-AR-001',
    type: 'SALE',
    quantityChange: -2,
    previousStock: 26,
    newStock: 24,
    reference: 'NV-0001',
    reason: 'Venta en mostrador',
    createdAt: todayIso(4),
  },
  {
    id: 'mov-3',
    productId: 'prod-4',
    productName: 'Vaso Cristal Acanalado Ámbar',
    sku: 'HOG-VA-004',
    type: 'SHRINKAGE',
    quantityChange: -1,
    previousStock: 19,
    newStock: 18,
    reference: 'MER-0001',
    reason: 'Merma por rotura en exhibición',
    createdAt: todayIso(6),
  },
]

const SEED_RETURN_RECORDS: ReturnRecord[] = []

function buildFiscalTaxBreakdown(
  items: { productId: string; productName: string; qty: number; unitPrice: number; total: number }[],
  products: Product[],
  discount = 0
): {
  fiscalItems: FiscalItem[]
  totalOpGravadas: number
  totalOpExoneradas: number
  totalOpInafectas: number
  totalIgv: number
} {
  const grossTotal = items.reduce((acc, i) => acc + i.total, 0)
  const discountRatio = grossTotal > 0 && discount > 0 ? Math.max(0, 1 - discount / grossTotal) : 1

  let totalOpGravadas = 0
  let totalOpExoneradas = 0
  let totalOpInafectas = 0
  let totalIgv = 0

  const fiscalItems: FiscalItem[] = items.map((i) => {
    const prod = products.find((p) => p.id === i.productId)
    const taxType = prod?.taxType || 'GRAVADO'
    const netLineTotal = Number((i.total * discountRatio).toFixed(2))
    const netUnitPrice = i.qty > 0 ? Number((netLineTotal / i.qty).toFixed(4)) : i.unitPrice

    if (taxType === 'EXONERADO') {
      totalOpExoneradas += netLineTotal
      return {
        descripcion: i.productName,
        cantidad: i.qty,
        precioUnitario: netUnitPrice,
        valorUnitario: netUnitPrice,
        subtotal: netLineTotal,
        igv: 0,
        total: netLineTotal,
        taxType,
      }
    }
    if (taxType === 'INAFECTO') {
      totalOpInafectas += netLineTotal
      return {
        descripcion: i.productName,
        cantidad: i.qty,
        precioUnitario: netUnitPrice,
        valorUnitario: netUnitPrice,
        subtotal: netLineTotal,
        igv: 0,
        total: netLineTotal,
        taxType,
      }
    }

    const valorUnitario = Number((netUnitPrice / 1.18).toFixed(4))
    const itemSub = Number((netLineTotal / 1.18).toFixed(2))
    const itemIgv = Number((netLineTotal - itemSub).toFixed(2))
    totalOpGravadas += itemSub
    totalIgv += itemIgv

    return {
      descripcion: i.productName,
      cantidad: i.qty,
      precioUnitario: netUnitPrice,
      valorUnitario,
      subtotal: itemSub,
      igv: itemIgv,
      total: netLineTotal,
      taxType,
    }
  })

  return {
    fiscalItems,
    totalOpGravadas: Number(totalOpGravadas.toFixed(2)),
    totalOpExoneradas: Number(totalOpExoneradas.toFixed(2)),
    totalOpInafectas: Number(totalOpInafectas.toFixed(2)),
    totalIgv: Number(totalIgv.toFixed(2)),
  }
}

export const useBoutiqueStore = create<BoutiqueState>()(
  persist(
    (set, get) => ({
      isAuthenticated: false,
      authMode: 'demo',
      isSyncing: false,
      userEmail: '',
      settings: {
        storeName: 'Joyería Miryan',
        subtitle: 'Ventas al por mayor y menor · Joyas en acero rose Xuping',
        ruc: '10458923101',
        razonSocial: 'Joyería Miryan',
        address: 'Av. Alfonso Ugarte #1386',
        phone: '977567393',
        logoUrl: '/logos/joyeria-miryan.png',
        palette: 'luxury-gold',
        currency: 'PEN',
        invoicingApiUrl: '',
        invoicingApiKey: '',
        boletaSerie: 'B001',
        facturaSerie: 'F001',
        nextBoletaNumber: 2,
        nextFacturaNumber: 1,
        categories: DEFAULT_CATEGORIES,
        dailyGoal: 600,
        componentStyles: DEFAULT_COMPONENT_STYLES,
        publicCatalogEnabled: false,
        publicSlug: 'joyeria-miryan',
        publicWhatsapp: '',
        catalogShowStock: true,
        catalogShowWholesale: false,
      },
      products: SEED_PRODUCTS,
      customers: SEED_CUSTOMERS,
      sales: SEED_SALES,
      cashSessions: [SEED_SESSION],
      expenses: [
        {
          id: 'exp-1',
          sessionId: 'sess-1',
          description: 'Bolsitas organza y papel seda para empaque',
          amount: 25,
          paymentMethod: 'CASH',
          createdAt: todayIso(2.5),
        },
      ],
      layaways: SEED_LAYAWAYS,
      suppliers: SEED_SUPPLIERS,
      purchaseOrders: SEED_PURCHASE_ORDERS,
      stockMovements: SEED_STOCK_MOVEMENTS,
      inventoryCounts: [],
      returnRecords: SEED_RETURN_RECORDS,
      cart: [],
      heldOrders: [],
      toast: null,

      loginDemo: (email = 'duena@atelierboutique.pe') => {
        set({ isAuthenticated: true, authMode: 'demo', userEmail: email })
      },

      loginSupabase: async (email, password) => {
        if (!isSupabaseConfigured) {
          throw new Error(
            'Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env.local.'
          )
        }
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        set({ isAuthenticated: true, authMode: 'supabase', userEmail: email })
        await get().fetchInitialData()
      },

      fetchInitialData: async () => {
        if (!isSupabaseConfigured || get().authMode !== 'supabase') return
        set({ isSyncing: true })
        try {
          const data = await fetchAllFromSupabase(get().settings)
          if (data) {
            set({
              settings: data.settings,
              products: data.products,
              customers: data.customers,
              sales: data.sales,
              cashSessions: data.cashSessions,
              expenses: data.expenses,
              layaways: data.layaways,
              suppliers: data.suppliers,
              purchaseOrders: data.purchaseOrders,
              stockMovements: data.stockMovements,
              inventoryCounts: data.inventoryCounts,
              returnRecords: data.returnRecords,
            })
            document.documentElement.dataset.palette = data.settings.palette
          }
        } catch (err) {
          console.error('[Supabase] Error en fetchInitialData:', err)
          get().showToast('No se pudieron cargar los datos de la nube', 'error')
        } finally {
          set({ isSyncing: false })
        }
      },

      logout: async () => {
        try {
          if (isSupabaseConfigured) {
            await supabase.auth.signOut()
          }
        } catch {
          // ignore offline
        }
        set({ isAuthenticated: false, authMode: 'demo', userEmail: '' })
      },

      addHeldOrder: (order) => {
        const next: HeldOrder = {
          ...order,
          id: generateUuid(),
          createdAt: new Date().toISOString(),
        }
        set((state) => ({ heldOrders: [next, ...state.heldOrders] }))
      },

      removeHeldOrder: (id) => {
        set((state) => ({ heldOrders: state.heldOrders.filter((h) => h.id !== id) }))
      },

      showToast: (message, type = 'success') => {
        set({ toast: { message, type } })
        setTimeout(() => {
          if (get().toast?.message === message) {
            set({ toast: null })
          }
        }, 3500)
      },

      clearToast: () => set({ toast: null }),

      updateSettings: (partial) => {
        set((state) => {
          const updated = { ...state.settings, ...partial }
          document.documentElement.dataset.palette = updated.palette
          return { settings: updated }
        })
        if (get().authMode === 'supabase') {
          void syncSettingsToDb(get().settings)
        }
      },

      addProduct: (p) => {
        const hasVariants = p.variants && p.variants.length > 0
        const computedStock = hasVariants
          ? p.variants!.reduce((acc, v) => acc + Math.max(0, v.stock), 0)
          : p.stock
        const newProduct: Product = {
          ...p,
          stock: computedStock,
          id: generateUuid(),
          createdAt: new Date().toISOString(),
        }
        set((state) => ({ products: [newProduct, ...state.products] }))
        if (get().authMode === 'supabase') {
          void upsertProductToDb(newProduct)
        }
      },

      updateProduct: (id, partial) => {
        let updatedProd: Product | undefined
        set((state) => ({
          products: state.products.map((p) => {
            if (p.id !== id) return p
            const merged = { ...p, ...partial }
            if (merged.variants && merged.variants.length > 0) {
              merged.stock = merged.variants.reduce((acc, v) => acc + Math.max(0, v.stock), 0)
            }
            updatedProd = merged
            return merged
          }),
        }))
        if (updatedProd && get().authMode === 'supabase') {
          void upsertProductToDb(updatedProd)
        }
      },

      deleteProduct: (id) => {
        set((state) => ({
          products: state.products.filter((p) => p.id !== id),
          cart: state.cart.filter((c) => c.product.id !== id),
        }))
        if (get().authMode === 'supabase') {
          void deleteProductFromDb(id)
        }
      },

      importProducts: ({ toCreate, toUpdate, newCategories }) => {
        const isoNow = new Date().toISOString()
        const createdProducts: Product[] = toCreate.map((item) => ({
          ...item,
          id: generateUuid(),
          createdAt: isoNow,
        }))
        const updatedList: Product[] = []

        set((state) => {
          const updateMap = new Map(toUpdate.map((u) => [u.id, u.partial]))
          const updatedProducts = state.products.map((p) => {
            const patch = updateMap.get(p.id)
            if (!patch) return p
            const merged = { ...p, ...patch }
            updatedList.push(merged)
            return merged
          })

          const existingCats = new Set(state.settings.categories)
          const mergedCategories =
            newCategories && newCategories.length > 0
              ? [
                  ...state.settings.categories,
                  ...newCategories.filter((c) => c.trim() && !existingCats.has(c.trim())),
                ]
              : state.settings.categories

          return {
            products: [...createdProducts, ...updatedProducts],
            settings:
              mergedCategories !== state.settings.categories
                ? { ...state.settings, categories: mergedCategories }
                : state.settings,
          }
        })

        if (get().authMode === 'supabase') {
          void upsertProductsBatchToDb([...createdProducts, ...updatedList])
          if (newCategories && newCategories.length > 0) {
            void syncSettingsToDb(get().settings)
          }
        }
      },

      addCustomer: (c) => {
        const newCustomer: Customer = {
          ...c,
          id: generateUuid(),
          createdAt: new Date().toISOString(),
        }
        set((state) => ({ customers: [newCustomer, ...state.customers] }))
        if (get().authMode === 'supabase') {
          void upsertCustomerToDb(newCustomer)
        }
        return newCustomer
      },

      updateCustomer: (id, partial) => {
        let updatedCust: Customer | undefined
        set((state) => ({
          customers: state.customers.map((c) => {
            if (c.id !== id) return c
            updatedCust = { ...c, ...partial }
            return updatedCust
          }),
        }))
        if (updatedCust && get().authMode === 'supabase') {
          void upsertCustomerToDb(updatedCust)
        }
      },

      deleteCustomer: (id) => {
        set((state) => ({
          customers: state.customers.filter((c) => c.id !== id),
        }))
        if (get().authMode === 'supabase') {
          void deleteCustomerFromDb(id)
        }
      },

      addToCart: (product, variantId) => {
        const variant = variantId
          ? product.variants?.find((v) => v.id === variantId)
          : undefined
        const availableStock = variant ? variant.stock : product.stock
        if (availableStock <= 0) {
          get().showToast('Producto sin stock disponible', 'error')
          return
        }
        set((state) => {
          const existing = state.cart.find(
            (c) => c.product.id === product.id && (c.variantId || undefined) === (variantId || undefined)
          )
          if (existing) {
            if (existing.qty >= availableStock) {
              return state
            }
            return {
              cart: state.cart.map((c) =>
                c.product.id === product.id && (c.variantId || undefined) === (variantId || undefined)
                  ? { ...c, qty: c.qty + 1 }
                  : c
              ),
            }
          }
          return {
            cart: [
              ...state.cart,
              {
                product,
                variantId: variant?.id,
                variantName: variant?.name,
                qty: 1,
              },
            ],
          }
        })
      },

      updateCartQty: (productId, qty, variantId) => {
        if (qty <= 0) {
          get().removeFromCart(productId, variantId)
          return
        }
        set((state) => ({
          cart: state.cart.map((c) => {
            if (
              c.product.id !== productId ||
              (c.variantId || undefined) !== (variantId || undefined)
            ) {
              return c
            }
            const variant = c.variantId
              ? c.product.variants?.find((v) => v.id === c.variantId)
              : undefined
            const maxStock = variant ? variant.stock : c.product.stock
            const clamped = Math.min(qty, maxStock)
            return { ...c, qty: clamped }
          }),
        }))
      },

      removeFromCart: (productId, variantId) => {
        set((state) => ({
          cart: state.cart.filter(
            (c) =>
              !(
                c.product.id === productId &&
                (c.variantId || undefined) === (variantId || undefined)
              )
          ),
        }))
      },

      clearCart: () => set({ cart: [] }),
      restoreCart: (items) => set({ cart: items }),

      completeSale: async ({
        customerName = 'Cliente Varios',
        customerDocType = '0',
        customerDocNumber = '',
        customerPhone = '',
        discount = 0,
        paymentBreakdown,
        documentType,
        notes = '',
      }) => {
        const state = get()
        if (state.cart.length === 0) {
          throw new Error('El carrito está vacío.')
        }
        const hasOpenSession = state.cashSessions.some((s) => s.status === 'OPEN')
        if (!hasOpenSession) {
          throw new Error('No se puede vender con la caja cerrada. Abre un turno antes de cobrar.')
        }

        const subtotal = Number(
          state.cart
            .reduce(
              (acc, item) => acc + getEffectiveUnitPrice(item.product, item.qty, item.variantId) * item.qty,
              0
            )
            .toFixed(2)
        )
        const safeDiscount = Math.max(0, Math.min(subtotal, Number(discount.toFixed(2))))
        const total = Math.max(0, Number((subtotal - safeDiscount).toFixed(2)))
        const paidSum = Number(paymentBreakdown.reduce((acc, p) => acc + p.amount, 0).toFixed(2))
        if (paymentBreakdown.length === 0 || paidSum + 0.01 < total) {
          throw new Error('El monto pagado es menor al total de la venta.')
        }

        const paymentMethod: PaymentMethod =
          paymentBreakdown.length > 1 ? 'MIXED' : paymentBreakdown[0].method

        const saleItems: SaleItem[] = state.cart.map((c) => {
          const unitPrice = getEffectiveUnitPrice(c.product, c.qty, c.variantId)
          return {
            productId: c.product.id,
            variantId: c.variantId,
            productName: c.product.name,
            variantLabel: [c.variantName, c.product.presentation, c.product.color]
              .filter(Boolean)
              .join(' · '),
            qty: c.qty,
            unitPrice,
            total: Number((unitPrice * c.qty).toFixed(2)),
          }
        })

        let fiscalSeriesNumber: string | undefined
        let fiscalStatus: 'NONE' | 'ACEPTADO' | 'PENDIENTE' = 'NONE'
        let fiscalHash: string | undefined
        let fiscalQr: string | undefined
        let nextBoleta = state.settings.nextBoletaNumber
        let nextFactura = state.settings.nextFacturaNumber

        if (documentType !== 'INTERNAL') {
          const docCode: FiscalDocumentType = documentType === 'FACTURA' ? '01' : '03'
          const serie =
            documentType === 'FACTURA'
              ? state.settings.facturaSerie
              : state.settings.boletaSerie

          let correlativo = documentType === 'FACTURA' ? nextFactura : nextBoleta
          if (state.authMode === 'supabase') {
            const rpcNum = await allocateFiscalCorrelativoRpc(documentType)
            if (rpcNum !== null) correlativo = rpcNum
          }

          const tax = buildFiscalTaxBreakdown(saleItems, state.products, safeDiscount)

          const res = await emitirComprobanteElectronico(
            {
              tipoDoc: docCode,
              serie,
              correlativo,
              fechaEmision: new Date().toISOString().slice(0, 10),
              moneda: state.settings.currency,
              emisor: {
                ruc: state.settings.ruc || '10000000001',
                razonSocial: state.settings.razonSocial || state.settings.storeName,
                direccion: state.settings.address || 'Lima, Perú',
              },
              cliente: {
                tipoDoc: customerDocType,
                numDoc: customerDocNumber || '-',
                rznSocial: customerName || 'Cliente Varios',
              },
              items: tax.fiscalItems,
              totalOpGravadas: tax.totalOpGravadas,
              totalOpExoneradas: tax.totalOpExoneradas,
              totalOpInafectas: tax.totalOpInafectas,
              totalIgv: tax.totalIgv,
              totalVenta: total,
            },
            {
              apiUrl: state.settings.invoicingApiUrl || undefined,
              apiKey: state.settings.invoicingApiKey || undefined,
            }
          )

          fiscalSeriesNumber = res.serieNumero
          fiscalStatus = res.cdrStatus === 'ACEPTADO' ? 'ACEPTADO' : 'PENDIENTE'
          fiscalHash = res.hashCpe
          fiscalQr = res.qrData

          if (documentType === 'FACTURA') nextFactura = correlativo + 1
          else nextBoleta = correlativo + 1
        }

        const saleNumber = `NV-${String(state.sales.length + 1).padStart(4, '0')}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`
        const newSale: Sale = {
          id: generateUuid(),
          saleNumber,
          customerName: customerName || 'Cliente Varios',
          customerDocType,
          customerDocNumber,
          customerPhone,
          items: saleItems,
          subtotal,
          discount: safeDiscount,
          total,
          paymentMethod,
          paymentBreakdown,
          documentType,
          fiscalSeriesNumber,
          fiscalStatus,
          fiscalHash,
          fiscalQr,
          notes,
          createdAt: new Date().toISOString(),
        }

        const syncedProducts: Product[] = []
        let syncedCustomer: Customer | null = null
        let generatedMovements: StockMovement[] = []

        // Deduct stock, save sale, and auto-sync named customer
        set((curr) => {
          const rawName = (newSale.customerName || '').trim()
          const isGenericCustomer =
            !rawName ||
            rawName.toLowerCase() === 'público general' ||
            rawName.toLowerCase() === 'publico general' ||
            rawName.toLowerCase() === 'cliente varios'

          let nextCustomers = curr.customers
          if (!isGenericCustomer) {
            const docClean = (newSale.customerDocNumber || '').trim()
            const hasRealDoc = docClean && docClean !== '00000000' && docClean !== '-'
            const existingIdx = curr.customers.findIndex((c) =>
              hasRealDoc
                ? c.docNumber.trim() === docClean
                : c.name.trim().toLowerCase() === rawName.toLowerCase()
            )
            if (existingIdx >= 0) {
              const existing = curr.customers[existingIdx]
              const needsPhone = !existing.phone && newSale.customerPhone
              const needsDoc =
                (!existing.docNumber || existing.docNumber === '00000000') && hasRealDoc
              if (needsPhone || needsDoc) {
                nextCustomers = curr.customers.map((c, i) => {
                  if (i !== existingIdx) return c
                  const updatedCust = {
                    ...c,
                    ...(needsPhone ? { phone: newSale.customerPhone } : {}),
                    ...(needsDoc
                      ? { docType: newSale.customerDocType, docNumber: docClean }
                      : {}),
                  }
                  syncedCustomer = updatedCust
                  return updatedCust
                })
              }
            } else {
              const createdCust: Customer = {
                id: generateUuid(),
                name: rawName,
                docType: newSale.customerDocType,
                docNumber: hasRealDoc ? docClean : '',
                phone: newSale.customerPhone || '',
                segment: newSale.customerDocType === '6' ? 'WHOLESALE' : 'RETAIL',
                createdAt: new Date().toISOString(),
              }
              syncedCustomer = createdCust
              nextCustomers = [createdCust, ...curr.customers]
            }
          }

          const runningStock = new Map<string, number>()
          generatedMovements = curr.cart.map((c) => {
            const prod = curr.products.find((p) => p.id === c.product.id)
            const prev = runningStock.get(c.product.id) ?? prod?.stock ?? c.product.stock
            const next = Math.max(0, prev - c.qty)
            runningStock.set(c.product.id, next)
            return {
              id: generateUuid(),
              productId: c.product.id,
              productName: c.product.name,
              sku: c.product.sku,
              variantId: c.variantId,
              variantLabel: c.variantName,
              type: 'SALE',
              quantityChange: -c.qty,
              previousStock: prev,
              newStock: next,
              reference: newSale.fiscalSeriesNumber || newSale.saleNumber,
              reason: 'Venta en mostrador',
              createdAt: newSale.createdAt,
            }
          })

          return {
            products: curr.products.map((prod) => {
              const soldItems = curr.cart.filter((c) => c.product.id === prod.id)
              if (soldItems.length === 0) return prod
              let updatedProd: Product
              if (prod.variants && prod.variants.length > 0) {
                const updatedVariants = prod.variants.map((v) => {
                  const soldQty = soldItems
                    .filter((s) => s.variantId === v.id)
                    .reduce((acc, s) => acc + s.qty, 0)
                  return soldQty > 0 ? { ...v, stock: Math.max(0, v.stock - soldQty) } : v
                })
                updatedProd = {
                  ...prod,
                  variants: updatedVariants,
                  stock: updatedVariants.reduce((acc, v) => acc + v.stock, 0),
                }
              } else {
                const totalSold = soldItems.reduce((acc, s) => acc + s.qty, 0)
                updatedProd = { ...prod, stock: Math.max(0, prod.stock - totalSold) }
              }
              syncedProducts.push(updatedProd)
              return updatedProd
            }),
            customers: nextCustomers,
            sales: [newSale, ...curr.sales],
            stockMovements: [...generatedMovements, ...curr.stockMovements],
            cart: [],
            settings: {
              ...curr.settings,
              nextBoletaNumber: nextBoleta,
              nextFacturaNumber: nextFactura,
            },
          }
        })

        if (get().authMode === 'supabase') {
          void insertSaleToDb(newSale)
          void upsertProductsBatchToDb(syncedProducts)
          void insertStockMovementsToDb(generatedMovements)
          if (syncedCustomer) void upsertCustomerToDb(syncedCustomer)
          if (documentType !== 'INTERNAL') void syncSettingsToDb(get().settings)
        }

        return newSale
      },

      upgradeSaleToFiscal: async (saleId, documentType, customer) => {
        const state = get()
        const sale = state.sales.find((s) => s.id === saleId)
        if (!sale) throw new Error('Venta no encontrada')

        const docCode: FiscalDocumentType = documentType === 'FACTURA' ? '01' : '03'
        const serie =
          documentType === 'FACTURA' ? state.settings.facturaSerie : state.settings.boletaSerie
        let correlativo =
          documentType === 'FACTURA'
            ? state.settings.nextFacturaNumber
            : state.settings.nextBoletaNumber

        if (state.authMode === 'supabase') {
          const rpcNum = await allocateFiscalCorrelativoRpc(documentType)
          if (rpcNum !== null) correlativo = rpcNum
        }

        const tax = buildFiscalTaxBreakdown(sale.items, state.products, sale.discount)

        const res = await emitirComprobanteElectronico(
          {
            tipoDoc: docCode,
            serie,
            correlativo,
            fechaEmision: new Date().toISOString().slice(0, 10),
            moneda: state.settings.currency,
            emisor: {
              ruc: state.settings.ruc || '10000000001',
              razonSocial: state.settings.razonSocial || state.settings.storeName,
              direccion: state.settings.address || 'Lima, Perú',
            },
            cliente: {
              tipoDoc: customer.docType,
              numDoc: customer.docNumber,
              rznSocial: customer.name,
            },
            items: tax.fiscalItems,
            totalOpGravadas: tax.totalOpGravadas,
            totalOpExoneradas: tax.totalOpExoneradas,
            totalOpInafectas: tax.totalOpInafectas,
            totalIgv: tax.totalIgv,
            totalVenta: sale.total,
          },
          {
            apiUrl: state.settings.invoicingApiUrl || undefined,
            apiKey: state.settings.invoicingApiKey || undefined,
          }
        )

        const updatedSale: Sale = {
          ...sale,
          customerName: customer.name,
          customerDocType: customer.docType,
          customerDocNumber: customer.docNumber,
          documentType,
          fiscalSeriesNumber: res.serieNumero,
          fiscalStatus: res.cdrStatus === 'ACEPTADO' ? 'ACEPTADO' : 'PENDIENTE',
          fiscalHash: res.hashCpe,
          fiscalQr: res.qrData,
        }

        set((curr) => ({
          sales: curr.sales.map((s) => (s.id === saleId ? updatedSale : s)),
          settings: {
            ...curr.settings,
            nextBoletaNumber:
              documentType === 'BOLETA' ? correlativo + 1 : curr.settings.nextBoletaNumber,
            nextFacturaNumber:
              documentType === 'FACTURA' ? correlativo + 1 : curr.settings.nextFacturaNumber,
          },
        }))

        if (get().authMode === 'supabase') {
          void updateSaleFiscalInDb(updatedSale)
          void syncSettingsToDb(get().settings)
        }

        return updatedSale
      },

      openCashSession: (openingCash) => {
        const newSession: CashSession = {
          id: generateUuid(),
          openedAt: new Date().toISOString(),
          openingCash,
          status: 'OPEN',
        }
        set((state) => ({ cashSessions: [newSession, ...state.cashSessions] }))
        if (get().authMode === 'supabase') {
          void upsertCashSessionToDb(newSession)
        }
      },

      closeCashSession: (declaredCash, notes = '') => {
        let closedSession: CashSession | undefined
        set((state) => ({
          cashSessions: state.cashSessions.map((s) => {
            if (s.status !== 'OPEN') return s
            const sessionSales = state.sales.filter(
              (sale) => !sale.layawayId && sale.createdAt >= s.openedAt
            )
            const layawayPaymentsInSession = state.layaways.flatMap((lay) =>
              lay.payments.filter(
                (p) => p.sessionId === s.id || (!p.sessionId && p.createdAt >= s.openedAt)
              )
            )
            const totalSales = Number(
              (
                sessionSales.reduce((acc, sale) => acc + sale.total, 0) +
                layawayPaymentsInSession.reduce((acc, p) => acc + p.amount, 0)
              ).toFixed(2)
            )
            const cashSales =
              sessionSales.reduce(
                (acc, sale) =>
                  acc +
                  sale.paymentBreakdown
                    .filter((b) => b.method === 'CASH')
                    .reduce((a, b) => a + b.amount, 0),
                0
              ) +
              layawayPaymentsInSession
                .filter((p) => p.method === 'CASH')
                .reduce((acc, p) => acc + p.amount, 0)

            const cashExpenses = state.expenses
              .filter(
                (e) =>
                  e.paymentMethod === 'CASH' &&
                  (e.sessionId === s.id || e.createdAt >= s.openedAt)
              )
              .reduce((acc, e) => acc + e.amount, 0)
            const expectedCash = Number((s.openingCash + cashSales - cashExpenses).toFixed(2))
            const difference = Number((declaredCash - expectedCash).toFixed(2))
            closedSession = {
              ...s,
              status: 'CLOSED',
              closedAt: new Date().toISOString(),
              declaredCash,
              expectedCash,
              difference,
              totalSales,
              notes,
            }
            return closedSession
          }),
        }))
        if (closedSession && get().authMode === 'supabase') {
          void upsertCashSessionToDb(closedSession)
        }
      },

      addExpense: (description, amount, paymentMethod = 'CASH') => {
        const openSession = get().cashSessions.find((s) => s.status === 'OPEN')
        const newExpense: Expense = {
          id: generateUuid(),
          sessionId: openSession?.id || 'general',
          description,
          amount,
          paymentMethod,
          createdAt: new Date().toISOString(),
        }
        set((state) => ({ expenses: [newExpense, ...state.expenses] }))
        if (get().authMode === 'supabase') {
          void insertExpenseToDb(newExpense, Boolean(openSession?.id))
        }
      },

      deleteExpense: (id) => {
        set((state) => ({
          expenses: state.expenses.filter((e) => e.id !== id),
        }))
        if (get().authMode === 'supabase') {
          void deleteExpenseFromDb(id)
        }
      },

      // --- Separados y Reservas ---
      createLayaway: ({
        customerName,
        customerDocType = '1',
        customerDocNumber = '',
        customerPhone = '',
        items,
        initialDeposit,
        depositMethod,
        depositReference,
        dueDate,
        notes = '',
      }) => {
        const state = get()
        if (items.length === 0) throw new Error('Agrega al menos un producto para separar.')

        const builtItems: LayawayItem[] = items.map((item) => {
          const prod = state.products.find((p) => p.id === item.productId)
          if (!prod) throw new Error('Producto no encontrado.')
          const variant = item.variantId
            ? prod.variants?.find((v) => v.id === item.variantId)
            : undefined
          const available = variant ? variant.stock : prod.stock
          if (item.qty > available) {
            throw new Error(`Stock insuficiente para ${prod.name} (disponible: ${available}).`)
          }
          const unitPrice =
            item.unitPrice !== undefined
              ? item.unitPrice
              : getEffectiveUnitPrice(prod, item.qty, item.variantId)
          return {
            productId: prod.id,
            productName: prod.name,
            variantId: item.variantId,
            variantLabel: [variant?.name, prod.presentation, prod.color].filter(Boolean).join(' · '),
            qty: item.qty,
            unitPrice,
            total: Number((unitPrice * item.qty).toFixed(2)),
          }
        })

        const total = Number(builtItems.reduce((acc, i) => acc + i.total, 0).toFixed(2))
        const paidAmount = Math.min(total, Math.max(0, Number(initialDeposit.toFixed(2))))
        const balance = Number(Math.max(0, total - paidAmount).toFixed(2))
        const nowIso = new Date().toISOString()
        const code = `SEP-${String(state.layaways.length + 1).padStart(4, '0')}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`
        const openSession = state.cashSessions.find((s) => s.status === 'OPEN')

        const payments: LayawayPayment[] =
          paidAmount > 0
            ? [
                {
                  id: generateUuid(),
                  amount: paidAmount,
                  method: depositMethod,
                  reference: depositReference,
                  notes: 'Abono inicial',
                  sessionId: openSession?.id,
                  createdAt: nowIso,
                },
              ]
            : []

        const newLayaway: Layaway = {
          id: generateUuid(),
          code,
          customerName: customerName.trim(),
          customerDocType,
          customerDocNumber: customerDocNumber.trim(),
          customerPhone: customerPhone.trim(),
          items: builtItems,
          total,
          paidAmount,
          balance,
          payments,
          dueDate,
          status: 'ACTIVE',
          notes,
          createdAt: nowIso,
        }

        const runningStock = new Map<string, number>()
        const movements: StockMovement[] = builtItems.map((item) => {
          const prod = state.products.find((p) => p.id === item.productId)!
          const prev = runningStock.get(prod.id) ?? prod.stock
          const next = Math.max(0, prev - item.qty)
          runningStock.set(prod.id, next)
          return {
            id: generateUuid(),
            productId: prod.id,
            productName: prod.name,
            sku: prod.sku,
            variantId: item.variantId,
            variantLabel: item.variantLabel,
            type: 'LAYAWAY',
            quantityChange: -item.qty,
            previousStock: prev,
            newStock: next,
            reference: code,
            reason: `Separado para ${customerName.trim()}`,
            createdAt: nowIso,
          }
        })

        const syncedProducts: Product[] = []
        set((curr) => ({
          products: curr.products.map((prod) => {
            const matched = builtItems.filter((i) => i.productId === prod.id)
            if (matched.length === 0) return prod
            let updatedProd: Product
            if (prod.variants && prod.variants.length > 0) {
              const updatedVariants = prod.variants.map((v) => {
                const qtySum = matched
                  .filter((x) => x.variantId === v.id)
                  .reduce((acc, x) => acc + x.qty, 0)
                return qtySum > 0 ? { ...v, stock: Math.max(0, v.stock - qtySum) } : v
              })
              updatedProd = {
                ...prod,
                variants: updatedVariants,
                stock: updatedVariants.reduce((acc, v) => acc + v.stock, 0),
              }
            } else {
              const qtySum = matched.reduce((acc, m) => acc + m.qty, 0)
              updatedProd = { ...prod, stock: Math.max(0, prod.stock - qtySum) }
            }
            syncedProducts.push(updatedProd)
            return updatedProd
          }),
          layaways: [newLayaway, ...curr.layaways],
          stockMovements: [...movements, ...curr.stockMovements],
        }))

        if (get().authMode === 'supabase') {
          void upsertLayawayToDb(newLayaway)
          void upsertProductsBatchToDb(syncedProducts)
          void insertStockMovementsToDb(movements)
        }

        return newLayaway
      },

      addLayawayPayment: (layawayId, { amount, method, reference, notes }) => {
        if (amount <= 0) throw new Error('El abono debe ser mayor a 0.')
        const openSession = get().cashSessions.find((s) => s.status === 'OPEN')
        let updatedLayaway: Layaway | undefined
        set((curr) => ({
          layaways: curr.layaways.map((lay) => {
            if (lay.id !== layawayId || lay.status !== 'ACTIVE') return lay
            const applied = Math.min(lay.balance, Number(amount.toFixed(2)))
            const newPaid = Number((lay.paidAmount + applied).toFixed(2))
            const newBalance = Number(Math.max(0, lay.total - newPaid).toFixed(2))
            const newPayment: LayawayPayment = {
              id: generateUuid(),
              amount: applied,
              method,
              reference,
              notes: notes || 'Abono a cuenta',
              sessionId: openSession?.id,
              createdAt: new Date().toISOString(),
            }
            updatedLayaway = {
              ...lay,
              paidAmount: newPaid,
              balance: newBalance,
              payments: [...lay.payments, newPayment],
            }
            return updatedLayaway
          }),
        }))
        if (updatedLayaway && get().authMode === 'supabase') {
          void upsertLayawayToDb(updatedLayaway)
        }
      },

      completeLayawayToSale: async ({ layawayId, documentType, finalPayment }) => {
        const state = get()
        const layaway = state.layaways.find((l) => l.id === layawayId)
        if (!layaway) throw new Error('Separado no encontrado.')
        if (layaway.status !== 'ACTIVE') throw new Error('Este separado ya fue cerrado o anulado.')
        const openSession = state.cashSessions.find((s) => s.status === 'OPEN')
        if (!openSession) {
          throw new Error('Abre un turno de caja antes de convertir el separado en venta.')
        }

        let updatedPayments = [...layaway.payments]
        if (layaway.balance > 0) {
          if (!finalPayment || finalPayment.amount < layaway.balance) {
            throw new Error('Debes completar el saldo pendiente para emitir la venta.')
          }
          updatedPayments = [
            ...updatedPayments,
            {
              id: generateUuid(),
              amount: layaway.balance,
              method: finalPayment.method,
              reference: finalPayment.reference,
              notes: 'Cancelación de saldo final',
              sessionId: openSession.id,
              createdAt: new Date().toISOString(),
            },
          ]
        }

        // Agrupar breakdown por método de pago
        const methodTotals = new Map<SinglePaymentMethod, number>()
        for (const p of updatedPayments) {
          methodTotals.set(p.method, Number(((methodTotals.get(p.method) || 0) + p.amount).toFixed(2)))
        }
        const paymentBreakdown: SplitPayment[] = Array.from(methodTotals.entries()).map(
          ([method, amount]) => ({ method, amount })
        )
        const paymentMethod: PaymentMethod =
          paymentBreakdown.length > 1 ? 'MIXED' : paymentBreakdown[0]?.method || 'CASH'

        const saleItems: SaleItem[] = layaway.items.map((i) => ({
          productId: i.productId,
          variantId: i.variantId,
          productName: i.productName,
          variantLabel: i.variantLabel,
          qty: i.qty,
          unitPrice: i.unitPrice,
          total: i.total,
        }))

        let fiscalSeriesNumber: string | undefined
        let fiscalStatus: 'NONE' | 'ACEPTADO' | 'PENDIENTE' = 'NONE'
        let fiscalHash: string | undefined
        let fiscalQr: string | undefined
        let nextBoleta = state.settings.nextBoletaNumber
        let nextFactura = state.settings.nextFacturaNumber

        if (documentType !== 'INTERNAL') {
          const docCode: FiscalDocumentType = documentType === 'FACTURA' ? '01' : '03'
          const serie =
            documentType === 'FACTURA'
              ? state.settings.facturaSerie
              : state.settings.boletaSerie
          let correlativo = documentType === 'FACTURA' ? nextFactura : nextBoleta
          if (state.authMode === 'supabase') {
            const rpcNum = await allocateFiscalCorrelativoRpc(documentType)
            if (rpcNum !== null) correlativo = rpcNum
          }

          const tax = buildFiscalTaxBreakdown(saleItems, state.products, 0)

          const res = await emitirComprobanteElectronico(
            {
              tipoDoc: docCode,
              serie,
              correlativo,
              fechaEmision: new Date().toISOString().slice(0, 10),
              moneda: state.settings.currency,
              emisor: {
                ruc: state.settings.ruc || '10000000001',
                razonSocial: state.settings.razonSocial || state.settings.storeName,
                direccion: state.settings.address || 'Lima, Perú',
              },
              cliente: {
                tipoDoc: layaway.customerDocType,
                numDoc: layaway.customerDocNumber || '-',
                rznSocial: layaway.customerName,
              },
              items: tax.fiscalItems,
              totalOpGravadas: tax.totalOpGravadas,
              totalOpExoneradas: tax.totalOpExoneradas,
              totalOpInafectas: tax.totalOpInafectas,
              totalIgv: tax.totalIgv,
              totalVenta: layaway.total,
            },
            {
              apiUrl: state.settings.invoicingApiUrl || undefined,
              apiKey: state.settings.invoicingApiKey || undefined,
            }
          )

          fiscalSeriesNumber = res.serieNumero
          fiscalStatus = res.cdrStatus === 'ACEPTADO' ? 'ACEPTADO' : 'PENDIENTE'
          fiscalHash = res.hashCpe
          fiscalQr = res.qrData

          if (documentType === 'FACTURA') nextFactura = correlativo + 1
          else nextBoleta = correlativo + 1
        }

        const saleNumber = `NV-${String(state.sales.length + 1).padStart(4, '0')}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`
        const newSale: Sale = {
          id: generateUuid(),
          saleNumber,
          customerName: layaway.customerName,
          customerDocType: layaway.customerDocType,
          customerDocNumber: layaway.customerDocNumber,
          customerPhone: layaway.customerPhone,
          items: saleItems,
          subtotal: layaway.total,
          discount: 0,
          total: layaway.total,
          paymentMethod,
          paymentBreakdown,
          documentType,
          fiscalSeriesNumber,
          fiscalStatus,
          fiscalHash,
          fiscalQr,
          layawayId: layaway.id,
          notes: `Liquidación de separado ${layaway.code}${layaway.notes ? ` · ${layaway.notes}` : ''}`,
          createdAt: new Date().toISOString(),
        }

        let updatedLayaway: Layaway | undefined
        set((curr) => ({
          sales: [newSale, ...curr.sales],
          layaways: curr.layaways.map((l) => {
            if (l.id !== layawayId) return l
            updatedLayaway = {
              ...l,
              paidAmount: layaway.total,
              balance: 0,
              payments: updatedPayments,
              status: 'COMPLETED',
              saleId: newSale.id,
              saleNumber: newSale.fiscalSeriesNumber || newSale.saleNumber,
            }
            return updatedLayaway
          }),
          settings: {
            ...curr.settings,
            nextBoletaNumber: nextBoleta,
            nextFacturaNumber: nextFactura,
          },
        }))

        if (get().authMode === 'supabase') {
          void insertSaleToDb(newSale)
          if (updatedLayaway) void upsertLayawayToDb(updatedLayaway)
          if (documentType !== 'INTERNAL') void syncSettingsToDb(get().settings)
        }

        return newSale
      },

      cancelLayaway: (layawayId, reason = 'Cancelación de separado') => {
        const state = get()
        const layaway = state.layaways.find((l) => l.id === layawayId)
        if (!layaway || layaway.status !== 'ACTIVE') return
        const nowIso = new Date().toISOString()

        const runningStock = new Map<string, number>()
        const movements: StockMovement[] = layaway.items.map((item) => {
          const prod = state.products.find((p) => p.id === item.productId)
          const prev = runningStock.get(item.productId) ?? prod?.stock ?? 0
          const next = prev + item.qty
          runningStock.set(item.productId, next)
          return {
            id: generateUuid(),
            productId: item.productId,
            productName: item.productName,
            sku: prod?.sku || '-',
            variantId: item.variantId,
            variantLabel: item.variantLabel,
            type: 'RETURN',
            quantityChange: item.qty,
            previousStock: prev,
            newStock: next,
            reference: layaway.code,
            reason,
            createdAt: nowIso,
          }
        })

        const syncedProducts: Product[] = []
        let updatedLayaway: Layaway | undefined
        set((curr) => ({
          products: curr.products.map((prod) => {
            const matched = layaway.items.filter((i) => i.productId === prod.id)
            if (matched.length === 0) return prod
            let updatedProd: Product
            if (prod.variants && prod.variants.length > 0) {
              const updatedVariants = prod.variants.map((v) => {
                const qtySum = matched
                  .filter((x) => x.variantId === v.id)
                  .reduce((acc, x) => acc + x.qty, 0)
                return qtySum > 0 ? { ...v, stock: v.stock + qtySum } : v
              })
              updatedProd = {
                ...prod,
                variants: updatedVariants,
                stock: updatedVariants.reduce((acc, v) => acc + v.stock, 0),
              }
            } else {
              const qtySum = matched.reduce((acc, m) => acc + m.qty, 0)
              updatedProd = { ...prod, stock: prod.stock + qtySum }
            }
            syncedProducts.push(updatedProd)
            return updatedProd
          }),
          layaways: curr.layaways.map((l) => {
            if (l.id !== layawayId) return l
            updatedLayaway = { ...l, status: 'CANCELLED', notes: reason || l.notes }
            return updatedLayaway
          }),
          stockMovements: [...movements, ...curr.stockMovements],
        }))

        if (get().authMode === 'supabase') {
          if (updatedLayaway) void upsertLayawayToDb(updatedLayaway)
          void upsertProductsBatchToDb(syncedProducts)
          void insertStockMovementsToDb(movements)
        }
      },

      // --- Proveedores y Compras ---
      addSupplier: (s) => {
        const newSupplier: Supplier = {
          ...s,
          id: generateUuid(),
          createdAt: new Date().toISOString(),
        }
        set((curr) => ({ suppliers: [newSupplier, ...curr.suppliers] }))
        if (get().authMode === 'supabase') {
          void upsertSupplierToDb(newSupplier)
        }
        return newSupplier
      },

      updateSupplier: (id, partial) => {
        let updatedSup: Supplier | undefined
        set((curr) => ({
          suppliers: curr.suppliers.map((s) => {
            if (s.id !== id) return s
            updatedSup = { ...s, ...partial }
            return updatedSup
          }),
        }))
        if (updatedSup && get().authMode === 'supabase') {
          void upsertSupplierToDb(updatedSup)
        }
      },

      deleteSupplier: (id) => {
        set((curr) => ({
          suppliers: curr.suppliers.filter((s) => s.id !== id),
        }))
        if (get().authMode === 'supabase') {
          void deleteSupplierFromDb(id)
        }
      },

      recordPurchase: ({
        supplierId,
        documentType,
        documentNumber,
        items,
        paymentStatus,
        paymentMethod,
        notes = '',
      }) => {
        const state = get()
        const supplier = state.suppliers.find((s) => s.id === supplierId)
        if (!supplier) throw new Error('Selecciona un proveedor válido.')
        if (items.length === 0) throw new Error('Agrega al menos un producto al ingreso.')

        const nowIso = new Date().toISOString()
        const purchaseNumber = `OC-${String(state.purchaseOrders.length + 1).padStart(4, '0')}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`

        const builtItems: PurchaseItem[] = items.map((item) => {
          const prod = state.products.find((p) => p.id === item.productId)
          if (!prod) throw new Error('Producto no encontrado.')
          const variant = item.variantId
            ? prod.variants?.find((v) => v.id === item.variantId)
            : undefined
          return {
            productId: prod.id,
            productName: prod.name,
            variantId: item.variantId,
            variantLabel: variant?.name,
            qty: item.qty,
            unitCost: item.unitCost,
            totalCost: Number((item.qty * item.unitCost).toFixed(2)),
          }
        })

        const total = Number(builtItems.reduce((acc, i) => acc + i.totalCost, 0).toFixed(2))
        const newPurchase: PurchaseOrder = {
          id: generateUuid(),
          purchaseNumber,
          supplierId: supplier.id,
          supplierName: supplier.name,
          documentType,
          documentNumber: documentNumber.trim() || purchaseNumber,
          items: builtItems,
          total,
          paymentStatus,
          paymentMethod,
          notes,
          createdAt: nowIso,
        }

        const runningStock = new Map<string, number>()
        const movements: StockMovement[] = builtItems.map((item) => {
          const prod = state.products.find((p) => p.id === item.productId)!
          const prev = runningStock.get(prod.id) ?? prod.stock
          const next = prev + item.qty
          runningStock.set(prod.id, next)
          return {
            id: generateUuid(),
            productId: prod.id,
            productName: prod.name,
            sku: prod.sku,
            variantId: item.variantId,
            variantLabel: item.variantLabel,
            type: 'PURCHASE',
            quantityChange: item.qty,
            previousStock: prev,
            newStock: next,
            reference: newPurchase.documentNumber || purchaseNumber,
            reason: `Compra a ${supplier.name}`,
            createdAt: nowIso,
          }
        })

        const syncedProducts: Product[] = []
        set((curr) => ({
          products: curr.products.map((prod) => {
            const matched = builtItems.filter((i) => i.productId === prod.id)
            if (matched.length === 0) return prod
            const latestCost = matched[matched.length - 1].unitCost
            let updatedProd: Product
            if (prod.variants && prod.variants.length > 0) {
              const updatedVariants = prod.variants.map((v) => {
                const matchedVar = matched.filter((x) => x.variantId === v.id)
                if (matchedVar.length === 0) return v
                const qtySum = matchedVar.reduce((acc, m) => acc + m.qty, 0)
                const varCost = matchedVar[matchedVar.length - 1].unitCost
                return { ...v, stock: v.stock + qtySum, cost: varCost }
              })
              updatedProd = {
                ...prod,
                cost: latestCost > 0 ? latestCost : prod.cost,
                supplier: supplier.name,
                variants: updatedVariants,
                stock: updatedVariants.reduce((acc, v) => acc + v.stock, 0),
              }
            } else {
              const qtySum = matched.reduce((acc, m) => acc + m.qty, 0)
              updatedProd = {
                ...prod,
                cost: latestCost > 0 ? latestCost : prod.cost,
                supplier: supplier.name,
                stock: prod.stock + qtySum,
              }
            }
            syncedProducts.push(updatedProd)
            return updatedProd
          }),
          purchaseOrders: [newPurchase, ...curr.purchaseOrders],
          stockMovements: [...movements, ...curr.stockMovements],
        }))

        if (get().authMode === 'supabase') {
          void insertPurchaseOrderToDb(newPurchase)
          void upsertProductsBatchToDb(syncedProducts)
          void insertStockMovementsToDb(movements)
        }

        return newPurchase
      },

      // --- Kardex y Toma de Inventario ---
      recordStockAdjustment: ({ productId, variantId, type, quantityChange, reason, reference }) => {
        const state = get()
        const prod = state.products.find((p) => p.id === productId)
        if (!prod) throw new Error('Producto no encontrado.')
        if (quantityChange === 0) throw new Error('La cantidad de ajuste debe ser distinta de 0.')

        const nowIso = new Date().toISOString()
        const variant = variantId ? prod.variants?.find((v) => v.id === variantId) : undefined
        const prev = prod.stock
        const nextTotal = Math.max(0, prev + quantityChange)

        const mov: StockMovement = {
          id: generateUuid(),
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          variantId,
          variantLabel: variant?.name,
          type,
          quantityChange,
          previousStock: prev,
          newStock: nextTotal,
          reference: reference || `AJ-${String(state.stockMovements.length + 1).padStart(4, '0')}`,
          reason: reason.trim() || 'Ajuste manual de inventario',
          createdAt: nowIso,
        }

        let updatedProd: Product | undefined
        set((curr) => ({
          products: curr.products.map((p) => {
            if (p.id !== productId) return p
            if (p.variants && p.variants.length > 0 && variantId) {
              const updatedVariants = p.variants.map((v) =>
                v.id === variantId ? { ...v, stock: Math.max(0, v.stock + quantityChange) } : v
              )
              updatedProd = {
                ...p,
                variants: updatedVariants,
                stock: updatedVariants.reduce((acc, v) => acc + v.stock, 0),
              }
              return updatedProd
            }
            updatedProd = { ...p, stock: Math.max(0, p.stock + quantityChange) }
            return updatedProd
          }),
          stockMovements: [mov, ...curr.stockMovements],
        }))

        if (get().authMode === 'supabase') {
          if (updatedProd) void upsertProductToDb(updatedProd)
          void insertStockMovementsToDb([mov])
        }
      },

      applyInventoryCount: ({ items, notes = '' }) => {
        const state = get()
        const nowIso = new Date().toISOString()
        const code = `INV-${String(state.inventoryCounts.length + 1).padStart(4, '0')}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`

        const countItems: InventoryCountItem[] = []
        const movements: StockMovement[] = []

        for (const entry of items) {
          const prod = state.products.find((p) => p.id === entry.productId)
          if (!prod) continue
          const diff = entry.countedStock - prod.stock
          countItems.push({
            productId: prod.id,
            productName: prod.name,
            sku: prod.sku,
            systemStock: prod.stock,
            countedStock: entry.countedStock,
            difference: diff,
          })
          if (diff !== 0) {
            movements.push({
              id: generateUuid(),
              productId: prod.id,
              productName: prod.name,
              sku: prod.sku,
              type: 'COUNT',
              quantityChange: diff,
              previousStock: prod.stock,
              newStock: Math.max(0, entry.countedStock),
              reference: code,
              reason: notes.trim() || 'Ajuste por conteo físico',
              createdAt: nowIso,
            })
          }
        }

        const record: InventoryCount = {
          id: generateUuid(),
          code,
          items: countItems,
          totalChecked: countItems.length,
          totalDiscrepancies: countItems.filter((i) => i.difference !== 0).length,
          notes,
          createdAt: nowIso,
        }

        const syncedProducts: Product[] = []
        set((curr) => ({
          products: curr.products.map((p) => {
            const match = countItems.find((i) => i.productId === p.id)
            if (!match || match.difference === 0) return p
            const targetTotal = Math.max(0, match.countedStock)
            let updatedProd: Product
            if (p.variants && p.variants.length > 0) {
              // Sincronizar variantes para evitar que la suma de variantes sobrescriba el conteo
              let remaining = targetTotal
              const updatedVariants = p.variants.map((v, idx) => {
                if (targetTotal === 0) return { ...v, stock: 0 }
                if (idx === p.variants!.length - 1) {
                  return { ...v, stock: Math.max(0, remaining) }
                }
                const ratio = p.stock > 0 ? v.stock / p.stock : 1 / p.variants!.length
                const alloc = Math.min(remaining, Math.round(targetTotal * ratio))
                remaining -= alloc
                return { ...v, stock: alloc }
              })
              updatedProd = {
                ...p,
                variants: updatedVariants,
                stock: updatedVariants.reduce((acc, v) => acc + v.stock, 0),
              }
            } else {
              updatedProd = { ...p, stock: targetTotal }
            }
            syncedProducts.push(updatedProd)
            return updatedProd
          }),
          inventoryCounts: [record, ...curr.inventoryCounts],
          stockMovements: [...movements, ...curr.stockMovements],
        }))

        if (get().authMode === 'supabase') {
          void insertInventoryCountToDb(record)
          void upsertProductsBatchToDb(syncedProducts)
          void insertStockMovementsToDb(movements)
        }

        return record
      },

      // --- Cambios, Devoluciones y Notas de Crédito ---
      createReturnRecord: async ({ saleId, items, resolution, refundMethod, reason }) => {
        const state = get()
        const sale = state.sales.find((s) => s.id === saleId)
        if (!sale) throw new Error('Venta original no encontrada.')
        if (items.length === 0) throw new Error('Selecciona al menos un producto a devolver.')

        // Validar cantidades ya devueltas anteriormente para esta venta
        const previousReturns = state.returnRecords.filter((r) => r.saleId === saleId)
        const returnedQtyMap = new Map<string, number>()
        for (const ret of previousReturns) {
          for (const ri of ret.items) {
            const key = `${ri.productId}::${ri.variantLabel || ''}`
            returnedQtyMap.set(key, (returnedQtyMap.get(key) || 0) + ri.qty)
          }
        }

        for (const reqItem of items) {
          const soldItem = sale.items.find(
            (si) =>
              si.productId === reqItem.productId &&
              (si.variantLabel || '') === (reqItem.variantLabel || '')
          )
          if (!soldItem) {
            throw new Error(`El producto ${reqItem.productName} no pertenece a esta venta.`)
          }
          const key = `${reqItem.productId}::${reqItem.variantLabel || ''}`
          const alreadyReturned = returnedQtyMap.get(key) || 0
          const availableToReturn = soldItem.qty - alreadyReturned
          if (reqItem.qty > availableToReturn) {
            throw new Error(
              availableToReturn <= 0
                ? `${reqItem.productName} ya fue devuelto en su totalidad.`
                : `Solo quedan ${availableToReturn} unidades disponibles para devolver de ${reqItem.productName}.`
            )
          }
          returnedQtyMap.set(key, alreadyReturned + reqItem.qty)
        }

        const nowIso = new Date().toISOString()
        const returnNumber = `DEV-${String(state.returnRecords.length + 1).padStart(4, '0')}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`
        const builtItems: ReturnItem[] = items.map((i) => ({
          productId: i.productId,
          variantId: i.variantId,
          productName: i.productName,
          variantLabel: i.variantLabel,
          qty: i.qty,
          unitPrice: i.unitPrice,
          total: Number((i.qty * i.unitPrice).toFixed(2)),
          condition: i.condition,
        }))
        const totalAmount = Number(builtItems.reduce((acc, i) => acc + i.total, 0).toFixed(2))

        let creditNoteSeries: string | undefined
        let creditNoteHash: string | undefined
        let creditNoteQr: string | undefined
        let storeVoucherCode: string | undefined

        if (resolution === 'CREDIT_NOTE') {
          const isFactura = sale.documentType === 'FACTURA'
          const serie = isFactura ? 'FC01' : 'BC01'
          // Correlativo separado por serie (BC01 vs FC01)
          const correlativo =
            state.returnRecords.filter(
              (r) => r.creditNoteSeries && r.creditNoteSeries.startsWith(serie)
            ).length + 1

          const tax = buildFiscalTaxBreakdown(builtItems, state.products, 0)

          const res = await emitirComprobanteElectronico(
            {
              tipoDoc: '07',
              serie,
              correlativo,
              fechaEmision: nowIso.slice(0, 10),
              moneda: state.settings.currency,
              emisor: {
                ruc: state.settings.ruc || '10000000001',
                razonSocial: state.settings.razonSocial || state.settings.storeName,
                direccion: state.settings.address || 'Lima, Perú',
              },
              cliente: {
                tipoDoc: sale.customerDocType,
                numDoc: sale.customerDocNumber || '-',
                rznSocial: sale.customerName,
              },
              items: tax.fiscalItems,
              totalOpGravadas: tax.totalOpGravadas,
              totalOpExoneradas: tax.totalOpExoneradas,
              totalOpInafectas: tax.totalOpInafectas,
              totalIgv: tax.totalIgv,
              totalVenta: totalAmount,
              codigoModificado: sale.fiscalSeriesNumber || sale.saleNumber,
              tipoDocModificado: isFactura ? '01' : '03',
              motivoModificacion: reason || 'Devolución de mercadería',
            },
            {
              apiUrl: state.settings.invoicingApiUrl || undefined,
              apiKey: state.settings.invoicingApiKey || undefined,
            }
          )
          creditNoteSeries = res.serieNumero
          creditNoteHash = res.hashCpe
          creditNoteQr = res.qrData
        } else if (resolution === 'STORE_CREDIT') {
          storeVoucherCode = `VALE-${String(state.returnRecords.length + 1).padStart(4, '0')}`
        }

        const newReturn: ReturnRecord = {
          id: generateUuid(),
          returnNumber,
          saleId: sale.id,
          saleNumber: sale.saleNumber,
          originalFiscalSeries: sale.fiscalSeriesNumber,
          customerName: sale.customerName,
          customerDocType: sale.customerDocType,
          customerDocNumber: sale.customerDocNumber,
          items: builtItems,
          totalAmount,
          resolution,
          refundMethod,
          creditNoteSeries,
          creditNoteHash,
          creditNoteQr,
          storeVoucherCode,
          reason: reason.trim() || 'Cambio / Devolución en tienda',
          createdAt: nowIso,
        }

        const runningStock = new Map<string, number>()
        const movements: StockMovement[] = builtItems.map((item) => {
          const prod = state.products.find((p) => p.id === item.productId)
          const prev = runningStock.get(item.productId) ?? prod?.stock ?? 0
          const isGood = item.condition === 'GOOD'
          const next = isGood ? prev + item.qty : prev
          runningStock.set(item.productId, next)
          return {
            id: generateUuid(),
            productId: item.productId,
            productName: item.productName,
            sku: prod?.sku || '-',
            variantId: item.variantId,
            variantLabel: item.variantLabel,
            type: isGood ? 'RETURN' : 'SHRINKAGE',
            quantityChange: isGood ? item.qty : 0,
            previousStock: prev,
            newStock: next,
            reference: creditNoteSeries || returnNumber,
            reason: isGood
              ? `Reingreso por devolución (${sale.saleNumber})`
              : `Devuelto dañado / merma (${sale.saleNumber})`,
            createdAt: nowIso,
          }
        })

        const openSession = state.cashSessions.find((s) => s.status === 'OPEN')
        const refundExpense: Expense | null =
          resolution === 'REFUND' && totalAmount > 0
            ? {
                id: generateUuid(),
                sessionId: openSession?.id || 'general',
                description: `Reembolso ${returnNumber} (${sale.fiscalSeriesNumber || sale.saleNumber})`,
                amount: totalAmount,
                paymentMethod: refundMethod || 'CASH',
                createdAt: nowIso,
              }
            : null

        const syncedProducts: Product[] = []
        set((curr) => ({
          products: curr.products.map((prod) => {
            const goodItems = builtItems.filter(
              (i) => i.productId === prod.id && i.condition === 'GOOD'
            )
            if (goodItems.length === 0) return prod
            let updatedProd: Product
            if (prod.variants && prod.variants.length > 0) {
              const updatedVariants = prod.variants.map((v) => {
                const matchedQty = goodItems
                  .filter(
                    (gi) =>
                      (gi.variantId && gi.variantId === v.id) ||
                      (!gi.variantId && gi.variantLabel?.includes(v.name))
                  )
                  .reduce((acc, gi) => acc + gi.qty, 0)
                return matchedQty > 0 ? { ...v, stock: v.stock + matchedQty } : v
              })
              // Fallback si no hubo match por variante específica
              const totalMatched = updatedVariants.reduce((acc, v) => acc + v.stock, 0)
              const qtySum = goodItems.reduce((acc, i) => acc + i.qty, 0)
              if (totalMatched === prod.stock && qtySum > 0) {
                updatedVariants[0] = { ...updatedVariants[0], stock: updatedVariants[0].stock + qtySum }
              }
              updatedProd = {
                ...prod,
                variants: updatedVariants,
                stock: updatedVariants.reduce((acc, v) => acc + v.stock, 0),
              }
            } else {
              const qtySum = goodItems.reduce((acc, i) => acc + i.qty, 0)
              updatedProd = { ...prod, stock: prod.stock + qtySum }
            }
            syncedProducts.push(updatedProd)
            return updatedProd
          }),
          returnRecords: [newReturn, ...curr.returnRecords],
          stockMovements: [...movements, ...curr.stockMovements],
          expenses: refundExpense ? [refundExpense, ...curr.expenses] : curr.expenses,
        }))

        if (get().authMode === 'supabase') {
          void insertSaleReturnToDb(newReturn)
          void upsertProductsBatchToDb(syncedProducts)
          void insertStockMovementsToDb(movements)
          if (refundExpense) void insertExpenseToDb(refundExpense, Boolean(openSession?.id))
        }

        return newReturn
      },
    }),
    {
      name: 'atelier-pos-boutique-v1',
      version: 6,
      migrate: (persistedState: unknown, version: number) => {
        const state = persistedState as Partial<BoutiqueState> | undefined
        if (!state) return persistedState
        let next = { ...state }
        if (version < 2 && next.settings?.storeName === 'Atelier Boutique') {
          next = {
            ...next,
            settings: {
              ...next.settings,
              storeName: 'Joyería Miryan',
              subtitle: 'Ventas al por mayor y menor · Joyas en acero rose Xuping',
              razonSocial:
                next.settings.razonSocial === 'Atelier Boutique E.I.R.L.'
                  ? 'Joyería Miryan'
                  : next.settings.razonSocial,
              address: 'Av. Alfonso Ugarte #1386',
              phone: '977567393',
            },
          }
        }
        if (version < 3 && !next.customers) {
          next = {
            ...next,
            customers: SEED_CUSTOMERS,
          }
        }
        if (version < 4 && next.settings && !next.settings.logoUrl) {
          next = {
            ...next,
            settings: {
              ...next.settings,
              logoUrl: '/logos/joyeria-miryan.png',
            },
          }
        }
        if (version < 5) {
          next = {
            ...next,
            layaways: next.layaways ?? SEED_LAYAWAYS,
            suppliers: next.suppliers ?? SEED_SUPPLIERS,
            purchaseOrders: next.purchaseOrders ?? SEED_PURCHASE_ORDERS,
            stockMovements: next.stockMovements ?? SEED_STOCK_MOVEMENTS,
            inventoryCounts: next.inventoryCounts ?? [],
            returnRecords: next.returnRecords ?? SEED_RETURN_RECORDS,
          }
        }
        if (version < 6) {
          next = {
            ...next,
            authMode: next.authMode ?? 'demo',
            heldOrders: next.heldOrders ?? [],
          }
        }
        return next
      },
    }
  )
)
