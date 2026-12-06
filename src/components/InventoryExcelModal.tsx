import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import {
  WarningCircle,
  CheckCircle,
  DownloadSimple,
  FileXls,
  Info,
  Stack,
  ArrowsClockwise,
  SlidersHorizontal,
  Sparkle,
  UploadSimple,
  X,
} from '@phosphor-icons/react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { CheckboxInput, FormField, SelectInput } from '@/components/ui/FormField'
import { useBoutiqueStore, type Product } from '@/store/useBoutiqueStore'
import { cn, formatCurrency } from '@/lib/utils'
import {
  EXPORT_COLUMNS,
  IMPORT_FIELDS,
  autoMapColumns,
  downloadInventoryTemplate,
  exportInventoryToFile,
  parseExcelFile,
  validateAndPrepareImport,
  type ColumnMapping,
  type DuplicateMode,
  type ExportColumnKey,
  type ImportFieldKey,
  type ParsedExcelWorkbook,
  type StockUpdateMode,
} from '@/lib/excelInventory'

export type ExcelModalTab = 'export' | 'import'

interface InventoryExcelModalProps {
  open: boolean
  initialTab?: ExcelModalTab
  onClose: () => void
  filteredProducts: Product[]
}

type ExportScope = 'all' | 'filtered' | 'low_stock' | 'active'
type PreviewFilter = 'all' | 'create' | 'update' | 'skip' | 'error'

export function InventoryExcelModal({
  open,
  initialTab = 'export',
  onClose,
  filteredProducts,
}: InventoryExcelModalProps) {
  const { products, settings, importProducts, showToast } = useBoutiqueStore()

  const [activeTab, setActiveTab] = useState<ExcelModalTab>(initialTab)

  // Export state
  const [exportFormat, setExportFormat] = useState<'xlsx' | 'csv'>('xlsx')
  const [exportScope, setExportScope] = useState<ExportScope>('all')
  const [selectedCols, setSelectedCols] = useState<ExportColumnKey[]>(() =>
    EXPORT_COLUMNS.filter((c) => c.defaultSelected).map((c) => c.key)
  )
  const [includeSummarySheet, setIncludeSummarySheet] = useState(true)
  const [includeTotalsRow, setIncludeTotalsRow] = useState(true)

  // Import state
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [parsing, setParsing] = useState(false)
  const [parseError, setParseError] = useState<string | null>(null)
  const [workbook, setWorkbook] = useState<ParsedExcelWorkbook | null>(null)
  const [selectedSheet, setSelectedSheet] = useState<string>('')
  const [mapping, setMapping] = useState<ColumnMapping>({} as ColumnMapping)
  const [showMapping, setShowMapping] = useState(false)
  const [duplicateMode, setDuplicateMode] = useState<DuplicateMode>('upsert')
  const [stockUpdateMode, setStockUpdateMode] = useState<StockUpdateMode>('replace')
  const [autoAddCategories, setAutoAddCategories] = useState(true)
  const [previewFilter, setPreviewFilter] = useState<PreviewFilter>('all')

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab)
    }
  }, [open, initialTab])

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.stock <= p.minStock),
    [products]
  )
  const activeProducts = useMemo(() => products.filter((p) => p.active), [products])

  const productsToExport = useMemo(() => {
    switch (exportScope) {
      case 'filtered':
        return filteredProducts
      case 'low_stock':
        return lowStockProducts
      case 'active':
        return activeProducts
      default:
        return products
    }
  }, [exportScope, products, filteredProducts, lowStockProducts, activeProducts])

  const toggleExportColumn = (key: ExportColumnKey) => {
    setSelectedCols((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    )
  }

  const handleRunExport = () => {
    if (productsToExport.length === 0) {
      showToast('No hay artículos en el alcance seleccionado', 'error')
      return
    }
    if (selectedCols.length === 0) {
      showToast('Selecciona al menos una columna para exportar', 'error')
      return
    }
    const { count, filename } = exportInventoryToFile({
      products: productsToExport,
      selectedColumns: selectedCols,
      format: exportFormat,
      includeSummarySheet: exportFormat === 'xlsx' && includeSummarySheet,
      includeTotalsRow,
      currency: settings.currency,
      storeName: settings.storeName,
    })
    showToast(`Exportados ${count} artículos en ${filename}`)
    onClose()
  }

  const handleDownloadTemplate = () => {
    downloadInventoryTemplate(settings.categories)
    showToast('Plantilla Excel descargada', 'info')
  }

  const processFile = async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase()
    if (!ext || !['xlsx', 'xls', 'csv'].includes(ext)) {
      setParseError('Formato no compatible. Sube un archivo .xlsx, .xls o .csv.')
      return
    }
    setParsing(true)
    setParseError(null)
    try {
      const parsed = await parseExcelFile(file)
      if (parsed.sheetNames.length === 0) {
        setParseError('El archivo está vacío o no contiene hojas válidas.')
        setWorkbook(null)
        return
      }
      const firstSheet =
        parsed.sheetNames.find((n) => n.toLowerCase() !== 'instrucciones') ||
        parsed.sheetNames[0]
      const sheetData = parsed.sheets[firstSheet]
      const initialMapping = autoMapColumns(sheetData.headers)
      setWorkbook(parsed)
      setSelectedSheet(firstSheet)
      setMapping(initialMapping)
      setPreviewFilter('all')
      // Open mapping automatically if required fields weren't auto-detected
      const missingRequired = !initialMapping.name || !initialMapping.price
      setShowMapping(missingRequired)
    } catch {
      setParseError('No se pudo leer el archivo Excel. Verifica que no esté dañado o protegido.')
      setWorkbook(null)
    } finally {
      setParsing(false)
    }
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      void processFile(file)
    }
    e.target.value = ''
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) {
      void processFile(file)
    }
  }

  const handleSheetChange = (sheetName: string) => {
    if (!workbook) return
    setSelectedSheet(sheetName)
    const sheetData = workbook.sheets[sheetName]
    const nextMapping = autoMapColumns(sheetData.headers)
    setMapping(nextMapping)
    setShowMapping(!nextMapping.name || !nextMapping.price)
  }

  const currentSheet = workbook && selectedSheet ? workbook.sheets[selectedSheet] : null

  const preparation = useMemo(() => {
    if (!currentSheet) return null
    return validateAndPrepareImport({
      rawRows: currentSheet.rows,
      mapping,
      existingProducts: products,
      existingCategories: settings.categories,
      duplicateMode,
      stockUpdateMode,
    })
  }, [
    currentSheet,
    mapping,
    products,
    settings.categories,
    duplicateMode,
    stockUpdateMode,
  ])

  const filteredPreviewRows = useMemo(() => {
    if (!preparation) return []
    if (previewFilter === 'all') return preparation.rows
    return preparation.rows.filter((r) => r.action === previewFilter)
  }, [preparation, previewFilter])

  const resetImport = () => {
    setWorkbook(null)
    setSelectedSheet('')
    setParseError(null)
    setPreviewFilter('all')
  }

  const handleConfirmImport = () => {
    if (!preparation) return
    const toCreate = preparation.rows
      .filter((r) => r.action === 'create')
      .map((r) => r.parsed)
    const toUpdate = preparation.rows
      .filter((r) => r.action === 'update' && r.existingProduct)
      .map((r) => ({
        id: r.existingProduct!.id,
        partial: {
          name: r.parsed.name,
          category: r.parsed.category,
          presentation: r.parsed.presentation,
          material: r.parsed.material,
          color: r.parsed.color,
          sizeOrMeasure: r.parsed.sizeOrMeasure,
          price: r.parsed.price,
          cost: r.parsed.cost,
          stock: r.parsed.stock,
          minStock: r.parsed.minStock,
          active: r.parsed.active,
          ...(r.parsed.imageUrl ? { imageUrl: r.parsed.imageUrl } : {}),
        },
      }))

    if (toCreate.length === 0 && toUpdate.length === 0) {
      showToast('No hay filas válidas para importar', 'error')
      return
    }

    importProducts({
      toCreate,
      toUpdate,
      newCategories: autoAddCategories ? preparation.newCategories : undefined,
    })

    const parts: string[] = []
    if (toCreate.length > 0) parts.push(`${toCreate.length} creados`)
    if (toUpdate.length > 0) parts.push(`${toUpdate.length} actualizados`)
    showToast(`Importación completada: ${parts.join(', ')}`)
    resetImport()
    onClose()
  }

  const mappingMissingRequired = !mapping.name || !mapping.price

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy="excel-modal-title"
      maxWidthClass="max-w-4xl"
      noPadding
    >
      {/* Modal Header */}
      <div
        className="px-6 py-4 border-b flex items-center justify-between gap-4 shrink-0"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--brand-accent-soft)',
              color: 'var(--brand-accent-text)',
            }}
          >
            <FileXls className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 id="excel-modal-title" className="font-heading text-lg font-bold truncate">
              Gestión Masiva en Excel
            </h2>
            <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
              Exporta reportes valorizados o importa y actualiza tu catálogo desde .xlsx / .csv
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-lg hover:bg-black/5 transition-colors cursor-pointer"
          aria-label="Cerrar modal"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tab Switcher */}
      <div
        className="px-6 pt-3 border-b flex items-center gap-2 shrink-0"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('export')}
          className={cn(
            'px-4 py-2.5 text-sm font-semibold rounded-t-lg border-b-2 transition-colors flex items-center gap-2 cursor-pointer',
            activeTab === 'export'
              ? 'border-[var(--brand-accent)] text-[var(--text-primary)] bg-[var(--bg-surface)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          )}
        >
          <DownloadSimple className="w-4 h-4" />
          Exportar Excel
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('import')}
          className={cn(
            'px-4 py-2.5 text-sm font-semibold rounded-t-lg border-b-2 transition-colors flex items-center gap-2 cursor-pointer',
            activeTab === 'import'
              ? 'border-[var(--brand-accent)] text-[var(--text-primary)] bg-[var(--bg-surface)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          )}
        >
          <UploadSimple className="w-4 h-4" />
          Importar Excel
          {preparation && (preparation.counts.create > 0 || preparation.counts.update > 0) && (
            <span
              className="text-[11px] font-mono-num px-1.5 py-0.5 rounded-full font-bold"
              style={{
                backgroundColor: 'var(--brand-accent-soft)',
                color: 'var(--brand-accent-text)',
              }}
            >
              {preparation.counts.create + preparation.counts.update}
            </span>
          )}
        </button>
      </div>

      {/* Modal Body */}
      <div className="p-6 overflow-y-auto space-y-5 flex-1 max-h-[68vh]">
        {activeTab === 'export' ? (
          <>
            {/* Format & Scope */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Format */}
              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  1. Formato de archivo
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setExportFormat('xlsx')}
                    className={cn(
                      'p-3 rounded-xl border text-left transition-all cursor-pointer',
                      exportFormat === 'xlsx'
                        ? 'border-[var(--brand-accent)] ring-1 ring-[var(--brand-accent)]'
                        : 'hover:bg-black/[0.02]'
                    )}
                    style={{
                      borderColor: exportFormat === 'xlsx' ? 'var(--brand-accent)' : 'var(--border-subtle)',
                      backgroundColor: exportFormat === 'xlsx' ? 'var(--brand-accent-soft)' : 'var(--bg-surface)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm">Excel (.xlsx)</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                        Recomendado
                      </span>
                    </div>
                    <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                      Libro nativo con hojas, totales y columnas ajustadas
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExportFormat('csv')}
                    className={cn(
                      'p-3 rounded-xl border text-left transition-all cursor-pointer',
                      exportFormat === 'csv'
                        ? 'border-[var(--brand-accent)] ring-1 ring-[var(--brand-accent)]'
                        : 'hover:bg-black/[0.02]'
                    )}
                    style={{
                      borderColor: exportFormat === 'csv' ? 'var(--brand-accent)' : 'var(--border-subtle)',
                      backgroundColor: exportFormat === 'csv' ? 'var(--brand-accent-soft)' : 'var(--bg-surface)',
                    }}
                  >
                    <span className="font-semibold text-sm block">CSV (.csv)</span>
                    <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                      Texto separado por comas UTF-8 (universal)
                    </p>
                  </button>
                </div>
              </div>

              {/* Scope */}
              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  2. Alcance de productos
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { id: 'all' as const, label: 'Todo el catálogo', count: products.length },
                    { id: 'filtered' as const, label: 'Filtro actual', count: filteredProducts.length },
                    { id: 'low_stock' as const, label: 'Stock bajo', count: lowStockProducts.length },
                    { id: 'active' as const, label: 'Solo activos', count: activeProducts.length },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setExportScope(opt.id)}
                      className={cn(
                        'px-3 py-2 rounded-lg border text-left flex items-center justify-between text-xs font-medium transition-all cursor-pointer',
                        exportScope === opt.id
                          ? 'border-[var(--brand-accent)] font-semibold'
                          : 'hover:bg-black/[0.02]'
                      )}
                      style={{
                        borderColor:
                          exportScope === opt.id ? 'var(--brand-accent)' : 'var(--border-subtle)',
                        backgroundColor:
                          exportScope === opt.id ? 'var(--brand-accent-soft)' : 'var(--bg-surface)',
                      }}
                    >
                      <span>{opt.label}</span>
                      <span className="font-mono-num font-bold">{opt.count}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Columns Picker */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  3. Columnas a incluir ({selectedCols.length} de {EXPORT_COLUMNS.length})
                </p>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedCols(EXPORT_COLUMNS.map((c) => c.key))}
                    className="font-semibold hover:underline cursor-pointer"
                    style={{ color: 'var(--brand-accent-text)' }}
                  >
                    Seleccionar todas
                  </button>
                  <span style={{ color: 'var(--border-strong)' }}>|</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedCols(['sku', 'name', 'category', 'cost', 'price', 'stock'])
                    }
                    className="font-semibold hover:underline cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Solo esenciales
                  </button>
                </div>
              </div>

              <div
                className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 p-3 rounded-xl border"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}
              >
                {EXPORT_COLUMNS.map((col) => {
                  const checked = selectedCols.includes(col.key)
                  return (
                    <label
                      key={col.key}
                      className={cn(
                        'flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors select-none',
                        checked ? 'bg-[var(--bg-surface)] font-medium' : 'opacity-70 hover:opacity-100'
                      )}
                      style={{
                        borderColor: checked ? 'var(--border-strong)' : 'transparent',
                      }}
                    >
                      <CheckboxInput
                        checked={checked}
                        onChange={() => toggleExportColumn(col.key)}
                      />
                      <span className="truncate">{col.label}</span>
                    </label>
                  )
                })}
              </div>
            </div>

            {/* Extra Options */}
            <div
              className="p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}
            >
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
                  <CheckboxInput
                    checked={includeTotalsRow}
                    onChange={(e) => setIncludeTotalsRow(e.target.checked)}
                  />
                  Incluir fila de totales al final
                </label>

                {exportFormat === 'xlsx' && (
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
                    <CheckboxInput
                      checked={includeSummarySheet}
                      onChange={(e) => setIncludeSummarySheet(e.target.checked)}
                    />
                    Agregar pestaña &ldquo;Resumen por Categoría&rdquo;
                  </label>
                )}
              </div>

              <div className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
                Valorización:{' '}
                <strong style={{ color: 'var(--text-primary)' }}>
                  {formatCurrency(
                    productsToExport.reduce((a, p) => a + p.price * p.stock, 0),
                    settings.currency
                  )}
                </strong>
              </div>
            </div>
          </>
        ) : (
          /* IMPORT TAB */
          <>
            {!workbook ? (
              <div className="space-y-4">
                {/* Template Helper Banner */}
                <div
                  className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-subtle)',
                  }}
                >
                  <div className="flex items-start gap-3">
                    <Sparkle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--brand-accent)' }} />
                    <div>
                      <p className="text-sm font-semibold">¿Primera vez importando?</p>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        Descarga nuestra plantilla Excel con ejemplos, tus categorías actuales y guía de columnas.
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleDownloadTemplate}
                    leftIcon={<DownloadSimple className="w-3.5 h-3.5" />}
                  >
                    Descargar plantilla
                  </Button>
                </div>

                {/* Dropzone */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault()
                    setIsDragging(true)
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    'border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all',
                    isDragging
                      ? 'border-[var(--brand-accent)] bg-[var(--brand-accent-soft)]'
                      : 'hover:border-[var(--border-strong)] hover:bg-black/[0.015]'
                  )}
                  style={{
                    borderColor: isDragging ? 'var(--brand-accent)' : 'var(--border-subtle)',
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <div
                    className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center mb-3"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <UploadSimple className="w-6 h-6" />
                  </div>
                  <p className="font-heading text-base font-bold">
                    {parsing
                      ? 'Leyendo archivo Excel...'
                      : 'Arrastra tu archivo Excel aquí o haz clic para seleccionarlo'}
                  </p>
                  <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
                    Formatos soportados: <strong>.xlsx</strong>, <strong>.xls</strong> y{' '}
                    <strong>.csv</strong>. También puedes re-importar un archivo exportado para actualizar stock y precios.
                  </p>
                </div>

                {parseError && (
                  <div className="p-3 rounded-xl border border-red-300 bg-red-50 text-red-800 text-xs flex items-center gap-2">
                    <WarningCircle className="w-4 h-4 shrink-0" />
                    <span>{parseError}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {/* Loaded File Bar */}
                <div
                  className="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-subtle)',
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FileXls className="w-5 h-5 shrink-0 text-emerald-600" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{workbook.fileName}</p>
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {currentSheet?.rows.length || 0} filas detectadas •{' '}
                        {currentSheet?.headers.length || 0} columnas
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {workbook.sheetNames.length > 1 && (
                      <div className="flex items-center gap-1.5">
                        <Stack className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
                        <SelectInput
                          compact
                          value={selectedSheet}
                          onChange={(e) => handleSheetChange(e.target.value)}
                          aria-label="Seleccionar hoja de Excel"
                        >
                          {workbook.sheetNames.map((name) => (
                            <option key={name} value={name}>
                              Hoja: {name}
                            </option>
                          ))}
                        </SelectInput>
                      </div>
                    )}

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setShowMapping((v) => !v)}
                      leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                    >
                      {showMapping ? 'Ocultar mapeo' : 'Mapear columnas'}
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={resetImport}
                      leftIcon={<ArrowsClockwise className="w-3.5 h-3.5" />}
                    >
                      Cambiar archivo
                    </Button>
                  </div>
                </div>

                {/* Column Mapping Panel */}
                {(showMapping || mappingMissingRequired) && currentSheet && (
                  <div
                    className="p-4 rounded-xl border space-y-3"
                    style={{
                      borderColor: mappingMissingRequired ? '#f59e0b' : 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider">
                          Mapeo de Columnas
                        </p>
                        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          Asocia las columnas de tu Excel con los campos del inventario. Los campos con * son obligatorios.
                        </p>
                      </div>
                      {mappingMissingRequired && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                          Asigna Nombre y Precio Venta
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                      {IMPORT_FIELDS.map((field) => (
                        <FormField key={field.key} label={field.label} required={field.required}>
                          {(a11y) => (
                            <SelectInput
                              {...a11y}
                              compact
                              value={mapping[field.key] || ''}
                              onChange={(e) =>
                                setMapping((prev) => ({
                                  ...prev,
                                  [field.key]: e.target.value,
                                }))
                              }
                            >
                              <option value="">— No importar —</option>
                              {currentSheet.headers.map((h) => (
                                <option key={h} value={h}>
                                  {h}
                                </option>
                              ))}
                            </SelectInput>
                          )}
                        </FormField>
                      ))}
                    </div>
                  </div>
                )}

                {/* Import Rules */}
                <div
                  className="p-3.5 rounded-xl border grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-subtle)',
                  }}
                >
                  <FormField label="Si el SKU ya existe">
                    {(a11y) => (
                      <SelectInput
                        {...a11y}
                        compact
                        value={duplicateMode}
                        onChange={(e) => setDuplicateMode(e.target.value as DuplicateMode)}
                      >
                        <option value="upsert">Actualizar existentes y crear nuevos</option>
                        <option value="create_only">Solo crear nuevos (omitir existentes)</option>
                        <option value="update_only">Solo actualizar existentes</option>
                      </SelectInput>
                    )}
                  </FormField>

                  <FormField label="Stock al actualizar">
                    {(a11y) => (
                      <SelectInput
                        {...a11y}
                        compact
                        value={stockUpdateMode}
                        onChange={(e) => setStockUpdateMode(e.target.value as StockUpdateMode)}
                        disabled={duplicateMode === 'create_only'}
                      >
                        <option value="replace">Reemplazar stock por el del Excel</option>
                        <option value="add">Sumar al stock actual (ingreso)</option>
                      </SelectInput>
                    )}
                  </FormField>

                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer select-none pb-2">
                    <CheckboxInput
                      checked={autoAddCategories}
                      onChange={(e) => setAutoAddCategories(e.target.checked)}
                    />
                    <span>
                      Crear categorías nuevas
                      {preparation && preparation.newCategories.length > 0 && (
                        <span
                          className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                          style={{
                            backgroundColor: 'var(--brand-accent-soft)',
                            color: 'var(--brand-accent-text)',
                          }}
                        >
                          +{preparation.newCategories.length}
                        </span>
                      )}
                    </span>
                  </label>
                </div>

                {/* Validation Summary & Filter Pills */}
                {preparation && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'all', label: 'Todas', count: preparation.counts.total, tone: 'neutral' },
                            { id: 'create', label: 'Nuevos', count: preparation.counts.create, tone: 'green' },
                            { id: 'update', label: 'Actualizar', count: preparation.counts.update, tone: 'blue' },
                            { id: 'skip', label: 'Omitidos', count: preparation.counts.skip, tone: 'gray' },
                            { id: 'error', label: 'Con errores', count: preparation.counts.error, tone: 'red' },
                          ] as const
                        ).map((pill) => (
                          <button
                            key={pill.id}
                            type="button"
                            onClick={() => setPreviewFilter(pill.id)}
                            className={cn(
                              'px-2.5 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5',
                              previewFilter === pill.id
                                ? 'border-[var(--brand-accent)] ring-1 ring-[var(--brand-accent)]'
                                : 'opacity-80 hover:opacity-100'
                            )}
                            style={{
                              borderColor:
                                previewFilter === pill.id
                                  ? 'var(--brand-accent)'
                                  : 'var(--border-subtle)',
                              backgroundColor: 'var(--bg-surface)',
                            }}
                          >
                            <span>{pill.label}</span>
                            <span className="font-mono-num font-bold">{pill.count}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Preview Table */}
                    <div
                      className="border rounded-xl overflow-hidden"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="max-h-60 overflow-auto">
                        <table className="w-full text-xs text-left border-collapse">
                          <thead
                            className="sticky top-0 z-10 border-b"
                            style={{
                              backgroundColor: 'var(--bg-subtle)',
                              borderColor: 'var(--border-subtle)',
                            }}
                          >
                            <tr>
                              <th className="py-2 px-3 font-semibold">Fila</th>
                              <th className="py-2 px-3 font-semibold">Acción</th>
                              <th className="py-2 px-3 font-semibold">SKU</th>
                              <th className="py-2 px-3 font-semibold">Nombre</th>
                              <th className="py-2 px-3 font-semibold">Categoría</th>
                              <th className="py-2 px-3 font-semibold text-right">Precio</th>
                              <th className="py-2 px-3 font-semibold text-right">Stock</th>
                              <th className="py-2 px-3 font-semibold">Validación</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                            {filteredPreviewRows.slice(0, 150).map((row) => (
                              <tr
                                key={row.rowIndex}
                                className={cn(
                                  row.action === 'error' && 'bg-red-50/60',
                                  row.action === 'skip' && 'opacity-55'
                                )}
                              >
                                <td className="py-2 px-3 font-mono-num" style={{ color: 'var(--text-muted)' }}>
                                  #{row.rowIndex}
                                </td>
                                <td className="py-2 px-3">
                                  {row.action === 'create' && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                      Nuevo
                                    </span>
                                  )}
                                  {row.action === 'update' && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                                      Actualizar
                                    </span>
                                  )}
                                  {row.action === 'skip' && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                                      Omitido
                                    </span>
                                  )}
                                  {row.action === 'error' && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800">
                                      Error
                                    </span>
                                  )}
                                </td>
                                <td className="py-2 px-3 font-mono-num">{row.parsed.sku}</td>
                                <td className="py-2 px-3 font-medium max-w-[180px] truncate">
                                  {row.parsed.name || '—'}
                                </td>
                                <td className="py-2 px-3">{row.parsed.category}</td>
                                <td className="py-2 px-3 text-right font-mono-num">
                                  {formatCurrency(row.parsed.price, settings.currency)}
                                </td>
                                <td className="py-2 px-3 text-right font-mono-num">
                                  {row.action === 'update' &&
                                  row.existingProduct &&
                                  row.existingProduct.stock !== row.parsed.stock ? (
                                    <span>
                                      <span style={{ color: 'var(--text-muted)' }}>
                                        {row.existingProduct.stock}
                                      </span>{' '}
                                      → <strong>{row.parsed.stock}</strong>
                                    </span>
                                  ) : (
                                    row.parsed.stock
                                  )}
                                </td>
                                <td className="py-2 px-3">
                                  {row.errors.length > 0 ? (
                                    <span className="text-red-700 font-medium">
                                      {row.errors.join(' · ')}
                                    </span>
                                  ) : (
                                    <span className="text-emerald-700 inline-flex items-center gap-1">
                                      <CheckCircle className="w-3.5 h-3.5" />
                                      Listo
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {filteredPreviewRows.length > 150 && (
                        <div
                          className="px-3 py-1.5 text-[11px] border-t"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: 'var(--bg-subtle)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          Mostrando las primeras 150 filas de {filteredPreviewRows.length}. Todas las filas válidas se importarán.
                        </div>
                      )}
                    </div>

                    {preparation.counts.error > 0 && (
                      <div className="p-2.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs flex items-center gap-2">
                        <Info className="w-4 h-4 shrink-0" />
                        <span>
                          Hay <strong>{preparation.counts.error}</strong> fila(s) con errores que serán omitidas automáticamente si continúas con la importación.
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal Footer */}
      <div
        className="px-6 py-4 border-t flex flex-wrap items-center justify-between gap-3 shrink-0"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}
      >
        <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {activeTab === 'export' ? (
            <span>
              Se exportarán <strong style={{ color: 'var(--text-primary)' }}>{productsToExport.length}</strong>{' '}
              artículos ({selectedCols.length} columnas) en formato{' '}
              <strong className="uppercase">{exportFormat}</strong>
            </span>
          ) : preparation ? (
            <span>
              Listos para procesar:{' '}
              <strong className="text-emerald-700">{preparation.counts.create} nuevos</strong>,{' '}
              <strong className="text-blue-700">{preparation.counts.update} actualizados</strong>
            </span>
          ) : (
            <span>Acepta archivos .xlsx, .xls y .csv</span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="secondary" size="md" onClick={onClose}>
            Cancelar
          </Button>
          {activeTab === 'export' ? (
            <Button
              variant="accent"
              size="md"
              onClick={handleRunExport}
              disabled={productsToExport.length === 0 || selectedCols.length === 0}
              leftIcon={<DownloadSimple className="w-4 h-4" />}
            >
              Descargar {exportFormat === 'xlsx' ? 'Excel (.xlsx)' : 'CSV (.csv)'}
            </Button>
          ) : (
            <Button
              variant="accent"
              size="md"
              onClick={handleConfirmImport}
              disabled={
                !preparation ||
                preparation.counts.create + preparation.counts.update === 0
              }
              leftIcon={<UploadSimple className="w-4 h-4" />}
            >
              Importar{' '}
              {preparation
                ? preparation.counts.create + preparation.counts.update
                : 0}{' '}
              artículos
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}
