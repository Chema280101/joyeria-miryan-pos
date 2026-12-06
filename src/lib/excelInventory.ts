import * as XLSX from 'xlsx'
import type { Product } from '@/store/useBoutiqueStore'

export type ExportColumnKey =
  | 'sku'
  | 'barcode'
  | 'name'
  | 'brand'
  | 'category'
  | 'presentation'
  | 'material'
  | 'color'
  | 'sizeOrMeasure'
  | 'cost'
  | 'price'
  | 'promoPrice'
  | 'wholesalePrice'
  | 'taxType'
  | 'marginPct'
  | 'stock'
  | 'minStock'
  | 'maxStock'
  | 'supplier'
  | 'location'
  | 'valuation'
  | 'active'
  | 'imageUrl'

export interface ExportColumnDef {
  key: ExportColumnKey
  label: string
  defaultSelected: boolean
  isNumeric?: boolean
}

export const EXPORT_COLUMNS: ExportColumnDef[] = [
  { key: 'sku', label: 'SKU / Código', defaultSelected: true },
  { key: 'barcode', label: 'Código de barras', defaultSelected: false },
  { key: 'name', label: 'Nombre del artículo', defaultSelected: true },
  { key: 'brand', label: 'Marca / Colección', defaultSelected: false },
  { key: 'category', label: 'Categoría', defaultSelected: true },
  { key: 'presentation', label: 'Formato / Presentación', defaultSelected: true },
  { key: 'material', label: 'Material', defaultSelected: true },
  { key: 'color', label: 'Color', defaultSelected: true },
  { key: 'sizeOrMeasure', label: 'Talla / Medida', defaultSelected: false },
  { key: 'cost', label: 'Costo', defaultSelected: true, isNumeric: true },
  { key: 'price', label: 'Precio Venta', defaultSelected: true, isNumeric: true },
  { key: 'promoPrice', label: 'Precio Oferta', defaultSelected: false, isNumeric: true },
  { key: 'wholesalePrice', label: 'Precio Mayorista', defaultSelected: false, isNumeric: true },
  { key: 'taxType', label: 'Afectación IGV', defaultSelected: false },
  { key: 'marginPct', label: 'Margen %', defaultSelected: true, isNumeric: true },
  { key: 'stock', label: 'Stock Actual', defaultSelected: true, isNumeric: true },
  { key: 'minStock', label: 'Stock Mínimo', defaultSelected: true, isNumeric: true },
  { key: 'maxStock', label: 'Stock Máximo', defaultSelected: false, isNumeric: true },
  { key: 'supplier', label: 'Proveedor', defaultSelected: false },
  { key: 'location', label: 'Ubicación', defaultSelected: false },
  { key: 'valuation', label: 'Valorización (PVP × Stock)', defaultSelected: true, isNumeric: true },
  { key: 'active', label: 'Estado', defaultSelected: true },
  { key: 'imageUrl', label: 'URL Imagen', defaultSelected: false },
]

export interface ExportOptions {
  products: Product[]
  selectedColumns: ExportColumnKey[]
  format: 'xlsx' | 'csv'
  includeSummarySheet: boolean
  includeTotalsRow: boolean
  currency: 'PEN' | 'USD'
  storeName?: string
}

function getColumnValue(p: Product, key: ExportColumnKey): string | number {
  switch (key) {
    case 'sku':
      return p.sku
    case 'barcode':
      return p.barcode || ''
    case 'name':
      return p.name
    case 'brand':
      return p.brand || ''
    case 'category':
      return p.category
    case 'presentation':
      return p.presentation
    case 'material':
      return p.material || ''
    case 'color':
      return p.color || ''
    case 'sizeOrMeasure':
      return p.sizeOrMeasure || ''
    case 'cost':
      return Number((p.cost || 0).toFixed(2))
    case 'price':
      return Number(p.price.toFixed(2))
    case 'promoPrice':
      return p.promoPrice ? Number(p.promoPrice.toFixed(2)) : ''
    case 'wholesalePrice':
      return p.wholesalePrice ? Number(p.wholesalePrice.toFixed(2)) : ''
    case 'taxType':
      return p.taxType || 'GRAVADO'
    case 'marginPct': {
      if (p.price <= 0) return 0
      return Math.round(((p.price - (p.cost || 0)) / p.price) * 100)
    }
    case 'stock':
      return p.stock
    case 'minStock':
      return p.minStock
    case 'maxStock':
      return p.maxStock ?? ''
    case 'supplier':
      return p.supplier || ''
    case 'location':
      return p.location || ''
    case 'valuation':
      return Number((p.price * p.stock).toFixed(2))
    case 'active':
      return p.active ? 'Activo' : 'Oculto'
    case 'imageUrl':
      return p.imageUrl || ''
  }
}

export function exportInventoryToFile(options: ExportOptions): { count: number; filename: string } {
  const { products, selectedColumns, format, includeSummarySheet, includeTotalsRow } = options
  const cols = EXPORT_COLUMNS.filter((c) => selectedColumns.includes(c.key))
  const dateStr = new Date().toISOString().slice(0, 10)

  const headers = cols.map((c) => c.label)
  const dataRows: (string | number)[][] = products.map((p) =>
    cols.map((c) => getColumnValue(p, c.key))
  )

  if (includeTotalsRow && products.length > 0) {
    const totalsRow: (string | number)[] = cols.map((c, idx) => {
      if (idx === 0) return 'TOTALES'
      if (c.key === 'name') return `${products.length} artículos`
      if (c.key === 'stock') return products.reduce((acc, p) => acc + p.stock, 0)
      if (c.key === 'valuation') {
        return Number(products.reduce((acc, p) => acc + p.price * p.stock, 0).toFixed(2))
      }
      if (c.key === 'cost') {
        return Number(products.reduce((acc, p) => acc + (p.cost || 0) * p.stock, 0).toFixed(2))
      }
      return ''
    })
    dataRows.push(totalsRow)
  }

  if (format === 'csv') {
    const escapeCsv = (val: string | number) => {
      const s = String(val)
      if (/[",\n\r]/.test(s)) {
        return `"${s.replace(/"/g, '""')}"`
      }
      return s
    }
    const csvContent =
      '\uFEFF' + [headers.map(escapeCsv).join(','), ...dataRows.map((r) => r.map(escapeCsv).join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const filename = `inventario-${dateStr}.csv`
    triggerDownload(blob, filename)
    return { count: products.length, filename }
  }

  // Native .xlsx workbook
  const wb = XLSX.utils.book_new()
  const aoa = [headers, ...dataRows]
  const ws = XLSX.utils.aoa_to_sheet(aoa)

  // Auto-fit column widths
  ws['!cols'] = cols.map((c, colIdx) => {
    const maxLen = Math.max(
      c.label.length,
      ...dataRows.map((r) => String(r[colIdx] ?? '').length)
    )
    return { wch: Math.min(Math.max(maxLen + 3, 10), 42) }
  })

  XLSX.utils.book_append_sheet(wb, ws, 'Inventario')

  if (includeSummarySheet) {
    const byCategory = new Map<
      string,
      { refs: number; units: number; costValue: number; retailValue: number; lowStock: number }
    >()
    for (const p of products) {
      const entry = byCategory.get(p.category) || {
        refs: 0,
        units: 0,
        costValue: 0,
        retailValue: 0,
        lowStock: 0,
      }
      entry.refs += 1
      entry.units += p.stock
      entry.costValue += (p.cost || 0) * p.stock
      entry.retailValue += p.price * p.stock
      if (p.stock <= p.minStock) entry.lowStock += 1
      byCategory.set(p.category, entry)
    }

    const summaryHeaders = [
      'Categoría',
      'Referencias',
      'Unidades',
      'Stock Bajo',
      'Costo Inventario',
      'Valorización Vitrina',
      'Margen %',
    ]
    const summaryRows: (string | number)[][] = Array.from(byCategory.entries())
      .sort((a, b) => b[1].retailValue - a[1].retailValue)
      .map(([cat, stat]) => {
        const margin =
          stat.retailValue > 0
            ? Math.round(((stat.retailValue - stat.costValue) / stat.retailValue) * 100)
            : 0
        return [
          cat,
          stat.refs,
          stat.units,
          stat.lowStock,
          Number(stat.costValue.toFixed(2)),
          Number(stat.retailValue.toFixed(2)),
          margin,
        ]
      })

    const totalCost = products.reduce((a, p) => a + (p.cost || 0) * p.stock, 0)
    const totalRetail = products.reduce((a, p) => a + p.price * p.stock, 0)
    const totalMargin =
      totalRetail > 0 ? Math.round(((totalRetail - totalCost) / totalRetail) * 100) : 0
    summaryRows.push([
      'TOTAL GENERAL',
      products.length,
      products.reduce((a, p) => a + p.stock, 0),
      products.filter((p) => p.stock <= p.minStock).length,
      Number(totalCost.toFixed(2)),
      Number(totalRetail.toFixed(2)),
      totalMargin,
    ])

    const wsSummary = XLSX.utils.aoa_to_sheet([summaryHeaders, ...summaryRows])
    wsSummary['!cols'] = [
      { wch: 24 },
      { wch: 14 },
      { wch: 12 },
      { wch: 12 },
      { wch: 18 },
      { wch: 22 },
      { wch: 12 },
    ]
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumen')
  }

  const filename = `inventario-${dateStr}.xlsx`
  XLSX.writeFile(wb, filename)
  return { count: products.length, filename }
}

export function downloadInventoryTemplate(categories: string[]): void {
  const wb = XLSX.utils.book_new()
  const sampleCat1 = categories[0] || 'Bisutería'
  const sampleCat2 = categories[1] || sampleCat1

  const headers = [
    'SKU',
    'Código de barras',
    'Nombre',
    'Marca / Colección',
    'Categoría',
    'Formato',
    'Material',
    'Color',
    'Talla / Medida',
    'Descripción',
    'Costo',
    'Precio Venta',
    'Precio Oferta',
    'Precio Mayorista',
    'Cant. Mín. Mayorista',
    'Afectación IGV',
    'Stock',
    'Stock Mínimo',
    'Stock Máximo',
    'Proveedor',
    'Ubicación',
    'Estado',
    'URL Imagen',
  ]

  const sampleRows = [
    [
      'ART-101',
      '7751234567890',
      'Aretes Aro Dorado Minimal',
      'Atelier Gold',
      sampleCat1,
      'Par',
      'Acero Quirúrgico',
      'Dorado',
      '2.5 cm',
      'Incluye cajita de terciopelo',
      18.5,
      45.0,
      39.0,
      32.0,
      6,
      'GRAVADO',
      12,
      3,
      40,
      'Importadora Lima SAC',
      'Vitrina A1',
      'Activo',
      '',
    ],
    [
      'ART-102',
      '7751234567891',
      'Collar Perla Barroca',
      'Atelier Gold',
      sampleCat1,
      'Unidad',
      'Plata 925',
      'Perla / Plata',
      '42 cm',
      'Evitar contacto con perfume',
      35.0,
      89.0,
      '',
      70.0,
      4,
      'GRAVADO',
      6,
      2,
      20,
      'Joyería Sur EIRL',
      'Vitrina A2',
      'Activo',
      '',
    ],
    [
      'ART-103',
      '',
      'Set Pulseras Tejidas x3',
      'Línea Verano',
      sampleCat2,
      'Set x3',
      'Hilo encerado',
      'Terracota',
      'Ajustable',
      'Presentación en bolsa organza',
      12.0,
      32.0,
      '',
      24.0,
      12,
      'EXONERADO',
      15,
      4,
      50,
      'Artesanías Cusco',
      'Estante 2',
      'Activo',
      '',
    ],
  ]

  const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows])
  ws['!cols'] = headers.map((h, i) => ({
    wch: Math.max(h.length + 4, ...sampleRows.map((r) => String(r[i] ?? '').length + 3), 14),
  }))
  XLSX.utils.book_append_sheet(wb, ws, 'Productos')

  const instructions = [
    ['Campo', 'Obligatorio', 'Descripción / Valores recomendados'],
    ['SKU', 'Recomendado', 'Código único del artículo. Si ya existe en tienda, permite actualizarlo.'],
    ['Código de barras', 'No', 'Código EAN / UPC para lector en punto de venta.'],
    ['Nombre', 'Sí', 'Nombre comercial del producto.'],
    ['Marca / Colección', 'No', 'Marca, diseñador o colección de temporada.'],
    ['Categoría', 'Recomendado', `Categorías actuales: ${categories.join(', ')}`],
    ['Formato', 'No', 'Unidad, Par, Set x2, Set x3, Set x4, Set x6, Docena (por defecto: Unidad).'],
    ['Material', 'No', 'Ej. Acero Quirúrgico, Plata 925, Cuero, Algodón.'],
    ['Color', 'No', 'Ej. Dorado, Negro, Rosa, Perla.'],
    ['Talla / Medida', 'No', 'Ej. M, 42 cm, Ajustable, Única.'],
    ['Descripción', 'No', 'Notas internas, cuidados o detalles de empaque.'],
    ['Costo', 'No', 'Costo unitario numérico (por defecto 0).'],
    ['Precio Venta', 'Sí', 'Precio al público mayor a 0.'],
    ['Precio Oferta', 'No', 'Precio promocional opcional (debe ser menor al Precio Venta).'],
    ['Precio Mayorista', 'No', 'Precio unitario al por mayor opcional.'],
    ['Cant. Mín. Mayorista', 'No', 'Cantidad mínima para aplicar precio mayorista (ej. 6 o 12).'],
    ['Afectación IGV', 'No', 'GRAVADO, EXONERADO o INAFECTO (por defecto GRAVADO).'],
    ['Stock', 'No', 'Existencia actual (número entero >= 0, por defecto 0).'],
    ['Stock Mínimo', 'No', 'Alerta de stock bajo (por defecto 3).'],
    ['Stock Máximo', 'No', 'Stock máximo sugerido opcional.'],
    ['Proveedor', 'No', 'Nombre del proveedor o importador.'],
    ['Ubicación', 'No', 'Ubicación física en tienda o almacén (ej. Vitrina A1).'],
    ['Estado', 'No', 'Activo / Oculto (por defecto Activo).'],
    ['URL Imagen', 'No', 'URL https://... opcional.'],
  ]
  const wsInfo = XLSX.utils.aoa_to_sheet(instructions)
  wsInfo['!cols'] = [{ wch: 18 }, { wch: 15 }, { wch: 68 }]
  XLSX.utils.book_append_sheet(wb, wsInfo, 'Instrucciones')

  XLSX.writeFile(wb, 'plantilla-inventario.xlsx')
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

// ==========================================
// IMPORT PARSING, MAPPING & VALIDATION
// ==========================================

export type ImportFieldKey =
  | 'sku'
  | 'barcode'
  | 'name'
  | 'brand'
  | 'category'
  | 'presentation'
  | 'material'
  | 'color'
  | 'sizeOrMeasure'
  | 'description'
  | 'cost'
  | 'price'
  | 'promoPrice'
  | 'wholesalePrice'
  | 'wholesaleMinQty'
  | 'taxType'
  | 'stock'
  | 'minStock'
  | 'maxStock'
  | 'supplier'
  | 'location'
  | 'active'
  | 'imageUrl'

export interface ImportFieldDef {
  key: ImportFieldKey
  label: string
  required?: boolean
}

export const IMPORT_FIELDS: ImportFieldDef[] = [
  { key: 'sku', label: 'SKU / Código' },
  { key: 'barcode', label: 'Código de barras' },
  { key: 'name', label: 'Nombre', required: true },
  { key: 'brand', label: 'Marca / Colección' },
  { key: 'category', label: 'Categoría' },
  { key: 'presentation', label: 'Formato / Presentación' },
  { key: 'material', label: 'Material' },
  { key: 'color', label: 'Color' },
  { key: 'sizeOrMeasure', label: 'Talla / Medida' },
  { key: 'description', label: 'Descripción / Notas' },
  { key: 'cost', label: 'Costo' },
  { key: 'price', label: 'Precio Venta', required: true },
  { key: 'promoPrice', label: 'Precio Oferta' },
  { key: 'wholesalePrice', label: 'Precio Mayorista' },
  { key: 'wholesaleMinQty', label: 'Cant. Mín. Mayorista' },
  { key: 'taxType', label: 'Afectación IGV' },
  { key: 'stock', label: 'Stock' },
  { key: 'minStock', label: 'Stock Mínimo' },
  { key: 'maxStock', label: 'Stock Máximo' },
  { key: 'supplier', label: 'Proveedor' },
  { key: 'location', label: 'Ubicación' },
  { key: 'active', label: 'Estado (Activo/Oculto)' },
  { key: 'imageUrl', label: 'URL Imagen' },
]

export type ColumnMapping = Record<ImportFieldKey, string>

export interface ParsedSheetData {
  headers: string[]
  rows: Record<string, unknown>[]
}

export interface ParsedExcelWorkbook {
  fileName: string
  sheetNames: string[]
  sheets: Record<string, ParsedSheetData>
}

export async function parseExcelFile(file: File): Promise<ParsedExcelWorkbook> {
  const buffer = await file.arrayBuffer()
  const wb = XLSX.read(buffer, { type: 'array' })
  const sheetNames = wb.SheetNames.filter((name) => {
    const ws = wb.Sheets[name]
    return ws && ws['!ref']
  })

  const sheets: Record<string, ParsedSheetData> = {}
  for (const name of sheetNames) {
    const ws = wb.Sheets[name]
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
      defval: '',
      raw: true,
    })
    // Extract headers from row 1 directly so empty columns aren't lost
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' })
    const firstRow = (aoa[0] || []).map((cell) => String(cell ?? '').trim()).filter(Boolean)
    const headerSet = new Set<string>(firstRow)
    for (const r of rawRows) {
      for (const k of Object.keys(r)) {
        if (k.trim() && !k.startsWith('__EMPTY')) headerSet.add(k)
      }
    }
    sheets[name] = {
      headers: Array.from(headerSet),
      rows: rawRows.filter((r) =>
        Object.values(r).some((v) => String(v ?? '').trim() !== '')
      ),
    }
  }

  return {
    fileName: file.name,
    sheetNames,
    sheets,
  }
}

function normalizeHeader(h: string): string {
  return h
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
}

const FIELD_ALIASES: Record<ImportFieldKey, string[]> = {
  sku: ['sku', 'codigo', 'code', 'cod', 'skucodigo', 'referencia', 'ref'],
  barcode: ['codigodebarras', 'codigobarras', 'barcode', 'ean', 'upc'],
  name: ['nombre', 'nombredelarticulo', 'producto', 'articulo', 'item', 'name', 'title'],
  brand: ['marca', 'coleccion', 'marcacoleccion', 'brand', 'linea'],
  category: ['categoria', 'category', 'familia', 'rubro', 'grupo'],
  presentation: ['formato', 'presentacion', 'formatopresentacion', 'presentation', 'empaque', 'unidad'],
  material: ['material', 'composicion', 'tela'],
  color: ['color', 'tono', 'variante'],
  sizeOrMeasure: ['talla', 'medida', 'tallamedida', 'size', 'tamano', 'dimension'],
  description: ['descripcion', 'notas', 'notasinternas', 'detalle', 'observaciones', 'description'],
  cost: ['costo', 'cost', 'costounitario', 'preciocompra', 'compra'],
  price: ['precio', 'precioventa', 'pvp', 'price', 'valor', 'venta'],
  promoPrice: ['preciooferta', 'oferta', 'promoprice', 'preciopromocional', 'promocion'],
  wholesalePrice: ['preciomayorista', 'mayorista', 'wholesale', 'wholesaleprice', 'pormayor'],
  wholesaleMinQty: ['cantminmayorista', 'cantidadminimamayorista', 'minmayorista', 'wholesaleminqty'],
  taxType: ['afectacionigv', 'igv', 'impuesto', 'taxtype', 'tributo'],
  stock: ['stock', 'stockactual', 'existencia', 'existencias', 'cantidad', 'qty', 'inventario'],
  minStock: ['minstock', 'stockminimo', 'minimo', 'alertastock', 'min'],
  maxStock: ['maxstock', 'stockmaximo', 'maximo'],
  supplier: ['proveedor', 'supplier', 'distribuidor', 'fabricante'],
  location: ['ubicacion', 'almacen', 'vitrina', 'estante', 'location'],
  active: ['estado', 'activo', 'active', 'status', 'visible', 'habilitado'],
  imageUrl: ['urlimagen', 'imagen', 'image', 'imageurl', 'foto', 'url'],
}

export function autoMapColumns(headers: string[]): ColumnMapping {
  const normalizedHeaders = headers.map((h) => ({ raw: h, norm: normalizeHeader(h) }))
  const mapping = {} as ColumnMapping

  for (const field of IMPORT_FIELDS) {
    const aliases = FIELD_ALIASES[field.key]
    // Exact normalized match first
    let found = normalizedHeaders.find((h) => aliases.includes(h.norm))
    // Fallback: partial contains
    if (!found) {
      found = normalizedHeaders.find((h) =>
        aliases.some((alias) => alias.length >= 4 && h.norm.includes(alias))
      )
    }
    mapping[field.key] = found ? found.raw : ''
  }

  return mapping
}

export type DuplicateMode = 'upsert' | 'create_only' | 'update_only'
export type StockUpdateMode = 'replace' | 'add'

export interface ImportRowPreview {
  rowIndex: number // 1-based Excel row (data starts at row 2)
  action: 'create' | 'update' | 'skip' | 'error'
  errors: string[]
  existingProduct?: Product
  parsed: Omit<Product, 'id' | 'createdAt'>
}

export interface ImportPreparationResult {
  rows: ImportRowPreview[]
  counts: {
    total: number
    create: number
    update: number
    skip: number
    error: number
  }
  newCategories: string[]
}

function parseNumber(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null
  }
  const s = String(val ?? '').trim()
  if (!s) return null
  // Strip currency symbols and spaces; handle comma decimal if no dot
  let cleaned = s.replace(/[S/$\s]/g, '')
  if (cleaned.includes(',') && !cleaned.includes('.')) {
    cleaned = cleaned.replace(',', '.')
  } else {
    cleaned = cleaned.replace(/,/g, '')
  }
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : null
}

function parseActive(val: unknown): boolean {
  const s = String(val ?? '').trim().toLowerCase()
  if (!s) return true
  if (['0', 'false', 'no', 'oculto', 'inactivo', 'inactive', 'hidden', 'desactivado'].includes(s)) {
    return false
  }
  return true
}

export function validateAndPrepareImport(params: {
  rawRows: Record<string, unknown>[]
  mapping: ColumnMapping
  existingProducts: Product[]
  existingCategories: string[]
  duplicateMode: DuplicateMode
  stockUpdateMode: StockUpdateMode
}): ImportPreparationResult {
  const {
    rawRows,
    mapping,
    existingProducts,
    existingCategories,
    duplicateMode,
    stockUpdateMode,
  } = params

  const bySku = new Map<string, Product>()
  for (const p of existingProducts) {
    if (p.sku.trim()) {
      bySku.set(p.sku.trim().toLowerCase(), p)
    }
  }

  const knownCategories = new Set(existingCategories.map((c) => c.trim()))
  const newCategoriesSet = new Set<string>()
  const seenSkusInFile = new Set<string>()

  const previews: ImportRowPreview[] = []
  let nextAutoSeq = existingProducts.length + 1

  const getCell = (row: Record<string, unknown>, field: ImportFieldKey): unknown => {
    const col = mapping[field]
    return col ? row[col] : ''
  }

  rawRows.forEach((raw, idx) => {
    const rowIndex = idx + 2
    const errors: string[] = []

    const rawSku = String(getCell(raw, 'sku') ?? '').trim()
    const rawBarcode = String(getCell(raw, 'barcode') ?? '').trim()
    const rawName = String(getCell(raw, 'name') ?? '').trim()
    const rawBrand = String(getCell(raw, 'brand') ?? '').trim()
    const rawCategory = String(getCell(raw, 'category') ?? '').trim() || existingCategories[0] || 'Bisutería'
    const rawPresentation = String(getCell(raw, 'presentation') ?? '').trim() || 'Unidad'
    const rawMaterial = String(getCell(raw, 'material') ?? '').trim()
    const rawColor = String(getCell(raw, 'color') ?? '').trim()
    const rawSize = String(getCell(raw, 'sizeOrMeasure') ?? '').trim()
    const rawDescription = String(getCell(raw, 'description') ?? '').trim()
    const rawSupplier = String(getCell(raw, 'supplier') ?? '').trim()
    const rawLocation = String(getCell(raw, 'location') ?? '').trim()
    const rawTaxType = String(getCell(raw, 'taxType') ?? '').trim().toUpperCase()
    const rawImage = String(getCell(raw, 'imageUrl') ?? '').trim()
    const active = parseActive(getCell(raw, 'active'))

    const costRaw = getCell(raw, 'cost')
    const priceRaw = getCell(raw, 'price')
    const promoRaw = getCell(raw, 'promoPrice')
    const wholesaleRaw = getCell(raw, 'wholesalePrice')
    const wholesaleMinRaw = getCell(raw, 'wholesaleMinQty')
    const stockRaw = getCell(raw, 'stock')
    const minStockRaw = getCell(raw, 'minStock')
    const maxStockRaw = getCell(raw, 'maxStock')

    // Skip footer total rows if user exported with totals row and re-imported
    if (rawSku.toUpperCase() === 'TOTALES' && !priceRaw) {
      previews.push({
        rowIndex,
        action: 'skip',
        errors: ['Fila de totales omitida'],
        parsed: {
          sku: rawSku,
          name: rawName,
          category: rawCategory,
          presentation: rawPresentation,
          price: 0,
          cost: 0,
          stock: 0,
          minStock: 3,
          imageUrl: '',
          active: true,
        },
      })
      return
    }

    if (!rawName) {
      errors.push('Falta el nombre del artículo')
    }

    const priceNum = parseNumber(priceRaw)
    if (priceNum === null || priceNum <= 0) {
      errors.push('Precio venta inválido (debe ser > 0)')
    }

    const costNum = String(costRaw ?? '').trim() === '' ? 0 : parseNumber(costRaw)
    if (costNum === null || costNum < 0) {
      errors.push('Costo inválido')
    }

    const stockNum = String(stockRaw ?? '').trim() === '' ? 0 : parseNumber(stockRaw)
    if (stockNum === null || stockNum < 0) {
      errors.push('Stock inválido')
    }

    const minStockNum = String(minStockRaw ?? '').trim() === '' ? 3 : parseNumber(minStockRaw)
    if (minStockNum === null || minStockNum < 0) {
      errors.push('Stock mínimo inválido')
    }

    const promoNum = String(promoRaw ?? '').trim() === '' ? undefined : parseNumber(promoRaw)
    if (promoNum === null || (promoNum !== undefined && promoNum <= 0)) {
      errors.push('Precio oferta inválido')
    }

    const wholesaleNum =
      String(wholesaleRaw ?? '').trim() === '' ? undefined : parseNumber(wholesaleRaw)
    if (wholesaleNum === null || (wholesaleNum !== undefined && wholesaleNum <= 0)) {
      errors.push('Precio mayorista inválido')
    }

    const wholesaleMinNum =
      String(wholesaleMinRaw ?? '').trim() === '' ? undefined : parseNumber(wholesaleMinRaw)
    if (wholesaleMinNum === null || (wholesaleMinNum !== undefined && wholesaleMinNum < 2)) {
      errors.push('Cant. mínima mayorista inválida (>= 2)')
    }

    const maxStockNum =
      String(maxStockRaw ?? '').trim() === '' ? undefined : parseNumber(maxStockRaw)
    if (maxStockNum === null || (maxStockNum !== undefined && maxStockNum < 0)) {
      errors.push('Stock máximo inválido')
    }

    const parsedTaxType =
      rawTaxType === 'EXONERADO' || rawTaxType === 'INAFECTO' ? rawTaxType : 'GRAVADO'

    if (rawImage && !rawImage.startsWith('data:image/') && !/^https?:\/\/.+/.test(rawImage)) {
      errors.push('URL de imagen inválida')
    }

    const skuKey = rawSku.toLowerCase()
    if (skuKey) {
      if (seenSkusInFile.has(skuKey)) {
        errors.push(`SKU duplicado en el archivo (${rawSku})`)
      }
      seenSkusInFile.add(skuKey)
    }

    const existing = skuKey ? bySku.get(skuKey) : undefined
    const finalSku = rawSku || `ART-${String(nextAutoSeq++).padStart(3, '0')}`

    const parsedStock = Math.floor(stockNum ?? 0)
    const effectiveStock =
      existing && stockUpdateMode === 'add' ? existing.stock + parsedStock : parsedStock

    const parsed: Omit<Product, 'id' | 'createdAt'> = {
      sku: finalSku,
      barcode: rawBarcode || undefined,
      name: rawName,
      brand: rawBrand || undefined,
      description: rawDescription || undefined,
      category: rawCategory,
      presentation: rawPresentation,
      material: rawMaterial,
      color: rawColor,
      sizeOrMeasure: rawSize,
      price: Number((priceNum ?? 0).toFixed(2)),
      promoPrice:
        typeof promoNum === 'number' && promoNum > 0 ? Number(promoNum.toFixed(2)) : undefined,
      wholesalePrice:
        typeof wholesaleNum === 'number' && wholesaleNum > 0
          ? Number(wholesaleNum.toFixed(2))
          : undefined,
      wholesaleMinQty:
        typeof wholesaleMinNum === 'number' && wholesaleMinNum >= 2
          ? Math.floor(wholesaleMinNum)
          : undefined,
      taxType: parsedTaxType,
      cost: Number((costNum ?? 0).toFixed(2)),
      stock: effectiveStock,
      minStock: Math.floor(minStockNum ?? 3),
      maxStock:
        typeof maxStockNum === 'number' && maxStockNum >= 0
          ? Math.floor(maxStockNum)
          : undefined,
      supplier: rawSupplier || undefined,
      location: rawLocation || undefined,
      imageUrl: rawImage,
      active,
    }

    let action: ImportRowPreview['action'] = 'create'
    if (errors.length > 0) {
      action = 'error'
    } else if (existing) {
      action = duplicateMode === 'create_only' ? 'skip' : 'update'
    } else {
      action = duplicateMode === 'update_only' ? 'skip' : 'create'
    }

    if ((action === 'create' || action === 'update') && rawCategory && !knownCategories.has(rawCategory)) {
      newCategoriesSet.add(rawCategory)
    }

    previews.push({
      rowIndex,
      action,
      errors,
      existingProduct: existing,
      parsed,
    })
  })

  return {
    rows: previews,
    counts: {
      total: previews.length,
      create: previews.filter((r) => r.action === 'create').length,
      update: previews.filter((r) => r.action === 'update').length,
      skip: previews.filter((r) => r.action === 'skip').length,
      error: previews.filter((r) => r.action === 'error').length,
    },
    newCategories: Array.from(newCategoriesSet),
  }
}
