import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  Plus,
  Minus,
  PencilSimple,
  Trash,
  UploadSimple,
  X,
  Package,
  SquaresFour,
  ListBullets,
  Warning,
  Copy,
  DownloadSimple,
  Eye,
  EyeSlash,
  Barcode,
  Tag,
  Cube,
  Stack,
  Hash,
} from '@phosphor-icons/react'
import {
  useBoutiqueStore,
  type Product,
  type ProductVariant,
  type TaxAffectation,
} from '@/store/useBoutiqueStore'
import { Button } from '@/components/ui/Button'
import { FormField, SelectInput, TextInput, TextareaInput } from '@/components/ui/FormField'
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/ui/Modal'
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable'
import { DataGrid } from '@/components/ui/DataGrid'
import { FilterToolbar } from '@/components/ui/FilterToolbar'
import { cn, formatCurrency } from '@/lib/utils'
import { compressProductImage } from '@/lib/imageOptimizer'
import { InventoryExcelModal, type ExcelModalTab } from '@/components/InventoryExcelModal'

type ModalTab = 'general' | 'pricing' | 'inventory' | 'variants'

interface ProductFormErrors {
  name?: string
  price?: string
  promoPrice?: string
  wholesalePrice?: string
  wholesaleMinQty?: string
  cost?: string
  stock?: string
  minStock?: string
  maxStock?: string
  imageUrl?: string
  variants?: string
}

const PRESENTATIONS = ['Unidad', 'Par', 'Set x2', 'Set x3', 'Set x4', 'Set x6', 'Docena']

const TAX_OPTIONS: { value: TaxAffectation; label: string }[] = [
  { value: 'GRAVADO', label: 'Gravado (IGV 18% incluido)' },
  { value: 'EXONERADO', label: 'Exonerado (0% IGV)' },
  { value: 'INAFECTO', label: 'Inafecto (0% IGV)' },
]

const EMPTY_FORM: Omit<Product, 'id' | 'createdAt'> = {
  sku: '',
  barcode: '',
  name: '',
  brand: '',
  description: '',
  category: 'Bisutería',
  presentation: 'Unidad',
  material: '',
  color: '',
  sizeOrMeasure: '',
  price: 0,
  promoPrice: undefined,
  wholesalePrice: undefined,
  wholesaleMinQty: undefined,
  taxType: 'GRAVADO',
  cost: 0,
  stock: 1,
  minStock: 3,
  maxStock: undefined,
  supplier: '',
  location: '',
  variants: [],
  imageUrl: '',
  active: true,
}

interface VariantDraft {
  id: string
  name: string
  sku: string
  barcode: string
  cost: string
  price: string
  stock: string
}

export function CatalogPage() {
  const { products, settings, addProduct, updateProduct, deleteProduct, showToast } =
    useBoutiqueStore()
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('Todas')
  const [onlyLowStock, setOnlyLowStock] = useState(false)
  const [sortBy, setSortBy] = useState<'DEFAULT' | 'LOW_STOCK' | 'NAME_ASC' | 'PRICE_DESC'>('DEFAULT')
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(8)
  const [modalOpen, setModalOpen] = useState(false)
  const [modalTab, setModalTab] = useState<ModalTab>('general')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [numFields, setNumFields] = useState({
    price: '',
    promoPrice: '',
    wholesalePrice: '',
    wholesaleMinQty: '',
    cost: '',
    stock: '1',
    minStock: '3',
    maxStock: '',
  })
  const [variantDrafts, setVariantDrafts] = useState<VariantDraft[]>([])
  const [attr1Values, setAttr1Values] = useState('')
  const [attr2Values, setAttr2Values] = useState('')
  const [bulkVariant, setBulkVariant] = useState({ cost: '', price: '', stock: '' })
  const [formErrors, setFormErrors] = useState<ProductFormErrors>({})
  const [compressing, setCompressing] = useState(false)
  const [excelModalOpen, setExcelModalOpen] = useState(false)
  const [excelModalTab, setExcelModalTab] = useState<ExcelModalTab>('export')

  const currencySymbol = settings.currency === 'USD' ? '$' : 'S/'

  const categories = ['Todas', ...settings.categories]

  const filtered = useMemo(() => {
    const list = products.filter((p) => {
      if (onlyLowStock && p.stock > p.minStock) return false
      const matchCat = selectedCategory === 'Todas' || p.category === selectedCategory
      const q = search.toLowerCase().trim()
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        (p.supplier || '').toLowerCase().includes(q) ||
        (p.location || '').toLowerCase().includes(q) ||
        (p.material || '').toLowerCase().includes(q) ||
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

    if (sortBy === 'LOW_STOCK') {
      return [...list].sort((a, b) => a.stock - b.stock)
    }
    if (sortBy === 'NAME_ASC') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name, 'es'))
    }
    if (sortBy === 'PRICE_DESC') {
      return [...list].sort((a, b) => b.price - a.price)
    }
    return list
  }, [products, onlyLowStock, selectedCategory, search, sortBy])

  const totalUnits = products.reduce((acc, p) => acc + p.stock, 0)
  const lowStockCount = products.filter((p) => p.stock <= p.minStock).length
  const totalValue = products.reduce((acc, p) => acc + p.price * p.stock, 0)
  const totalCostValue = products.reduce((acc, p) => acc + (p.cost || 0) * p.stock, 0)
  const marginPct =
    totalValue > 0 ? Math.round(((totalValue - totalCostValue) / totalValue) * 100) : 0

  const handleAdjustStock = (p: Product, delta: number) => {
    const nextStock = Math.max(0, p.stock + delta)
    if (nextStock === p.stock) return
    updateProduct(p.id, { stock: nextStock })
  }

  const openExcelModal = (tab: ExcelModalTab) => {
    setExcelModalTab(tab)
    setExcelModalOpen(true)
  }

  const toVariantDrafts = (variants?: ProductVariant[]): VariantDraft[] =>
    (variants || []).map((v) => ({
      id: v.id,
      name: v.name,
      sku: v.sku,
      barcode: v.barcode || '',
      cost: v.cost && v.cost > 0 ? String(v.cost) : '',
      price: v.price && v.price > 0 ? String(v.price) : '',
      stock: String(v.stock),
    }))

  const generateBarcode = () => {
    const base = String(Math.floor(100000000000 + Math.random() * 899999999999))
    setForm((prev) => ({ ...prev, barcode: base }))
  }

  const addVariantRow = () => {
    const idx = variantDrafts.length + 1
    const baseSku = form.sku.trim() || 'ART'
    setVariantDrafts((prev) => [
      ...prev,
      {
        id: `var-${Date.now()}-${idx}`,
        name: '',
        sku: `${baseSku}-V${idx}`,
        barcode: '',
        cost: '',
        price: '',
        stock: '1',
      },
    ])
    if (formErrors.variants) setFormErrors((prev) => ({ ...prev, variants: undefined }))
  }

  const generateVariantMatrix = () => {
    const list1 = attr1Values
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const list2 = attr2Values
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    if (list1.length === 0 && list2.length === 0) return

    const combinations: { name: string; skuCode: string }[] = []
    const toCode = (val: string) =>
      val
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 4)
        .toUpperCase() || 'VAR'

    if (list1.length > 0 && list2.length > 0) {
      for (const a of list1) {
        for (const b of list2) {
          combinations.push({
            name: `${a} · ${b}`,
            skuCode: `${toCode(a)}-${toCode(b)}`,
          })
        }
      }
    } else {
      const single = list1.length > 0 ? list1 : list2
      for (const a of single) {
        combinations.push({ name: a, skuCode: toCode(a) })
      }
    }

    const baseSku = form.sku.trim() || 'ART'
    const existingNames = new Set(variantDrafts.map((v) => v.name.trim().toLowerCase()))
    const now = Date.now()
    const created: VariantDraft[] = combinations
      .filter((c) => !existingNames.has(c.name.toLowerCase()))
      .map((c, idx) => ({
        id: `var-${now}-${idx}`,
        name: c.name,
        sku: `${baseSku}-${c.skuCode}`,
        barcode: '',
        cost: '',
        price: '',
        stock: '1',
      }))

    if (created.length === 0) {
      showToast('Esas combinaciones ya existen en la tabla', 'info')
      return
    }

    setVariantDrafts((prev) => [...prev, ...created])
    setAttr1Values('')
    setAttr2Values('')
    if (formErrors.variants) setFormErrors((prev) => ({ ...prev, variants: undefined }))
    showToast(`${created.length} variantes generadas`)
  }

  const applyBulkToVariants = () => {
    if (variantDrafts.length === 0) return
    setVariantDrafts((prev) =>
      prev.map((v) => ({
        ...v,
        cost: bulkVariant.cost.trim() !== '' ? bulkVariant.cost : v.cost,
        price: bulkVariant.price.trim() !== '' ? bulkVariant.price : v.price,
        stock: bulkVariant.stock.trim() !== '' ? bulkVariant.stock : v.stock,
      }))
    )
    setBulkVariant({ cost: '', price: '', stock: '' })
    showToast('Valores aplicados a todas las variantes', 'info')
  }

  const updateVariantRow = (id: string, patch: Partial<VariantDraft>) => {
    setVariantDrafts((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)))
    if (formErrors.variants) setFormErrors((prev) => ({ ...prev, variants: undefined }))
  }

  const removeVariantRow = (id: string) => {
    setVariantDrafts((prev) => prev.filter((v) => v.id !== id))
  }

  const openNew = () => {
    setEditingId(null)
    setModalTab('general')
    setForm({
      ...EMPTY_FORM,
      sku: `ART-${String(products.length + 1).padStart(3, '0')}`,
      category: settings.categories[0] || 'Bisutería',
    })
    setNumFields({
      price: '',
      promoPrice: '',
      wholesalePrice: '',
      wholesaleMinQty: '',
      cost: '',
      stock: '1',
      minStock: '3',
      maxStock: '',
    })
    setVariantDrafts([])
    setAttr1Values('')
    setAttr2Values('')
    setBulkVariant({ cost: '', price: '', stock: '' })
    setFormErrors({})
    setModalOpen(true)
  }

  const openDuplicate = (p: Product) => {
    setEditingId(null)
    setModalTab('general')
    setForm({
      sku: `${p.sku}-2`,
      barcode: '',
      name: `${p.name} (Copia)`,
      brand: p.brand || '',
      description: p.description || '',
      category: p.category,
      presentation: p.presentation,
      material: p.material || '',
      color: p.color || '',
      sizeOrMeasure: p.sizeOrMeasure || '',
      price: p.price,
      promoPrice: p.promoPrice,
      wholesalePrice: p.wholesalePrice,
      wholesaleMinQty: p.wholesaleMinQty,
      taxType: p.taxType || 'GRAVADO',
      cost: p.cost,
      stock: p.stock,
      minStock: p.minStock,
      maxStock: p.maxStock,
      supplier: p.supplier || '',
      location: p.location || '',
      variants: p.variants || [],
      imageUrl: p.imageUrl,
      active: p.active,
    })
    setNumFields({
      price: p.price ? String(p.price) : '',
      promoPrice: p.promoPrice ? String(p.promoPrice) : '',
      wholesalePrice: p.wholesalePrice ? String(p.wholesalePrice) : '',
      wholesaleMinQty: p.wholesaleMinQty ? String(p.wholesaleMinQty) : '',
      cost: p.cost ? String(p.cost) : '',
      stock: String(p.stock),
      minStock: String(p.minStock),
      maxStock: p.maxStock ? String(p.maxStock) : '',
    })
    setVariantDrafts(
      (p.variants || []).map((v, i) => ({
        id: `var-${Date.now()}-${i}`,
        name: v.name,
        sku: `${v.sku}-2`,
        barcode: '',
        cost: v.cost && v.cost > 0 ? String(v.cost) : '',
        price: v.price && v.price > 0 ? String(v.price) : '',
        stock: String(v.stock),
      }))
    )
    setAttr1Values('')
    setAttr2Values('')
    setBulkVariant({ cost: '', price: '', stock: '' })
    setFormErrors({})
    setModalOpen(true)
  }

  const openEdit = (p: Product) => {
    setEditingId(p.id)
    setModalTab('general')
    setForm({
      sku: p.sku,
      barcode: p.barcode || '',
      name: p.name,
      brand: p.brand || '',
      description: p.description || '',
      category: p.category,
      presentation: p.presentation,
      material: p.material || '',
      color: p.color || '',
      sizeOrMeasure: p.sizeOrMeasure || '',
      price: p.price,
      promoPrice: p.promoPrice,
      wholesalePrice: p.wholesalePrice,
      wholesaleMinQty: p.wholesaleMinQty,
      taxType: p.taxType || 'GRAVADO',
      cost: p.cost,
      stock: p.stock,
      minStock: p.minStock,
      maxStock: p.maxStock,
      supplier: p.supplier || '',
      location: p.location || '',
      variants: p.variants || [],
      imageUrl: p.imageUrl,
      active: p.active,
    })
    setNumFields({
      price: p.price ? String(p.price) : '',
      promoPrice: p.promoPrice ? String(p.promoPrice) : '',
      wholesalePrice: p.wholesalePrice ? String(p.wholesalePrice) : '',
      wholesaleMinQty: p.wholesaleMinQty ? String(p.wholesaleMinQty) : '',
      cost: p.cost ? String(p.cost) : '',
      stock: String(p.stock),
      minStock: String(p.minStock),
      maxStock: p.maxStock ? String(p.maxStock) : '',
    })
    setVariantDrafts(toVariantDrafts(p.variants))
    setFormErrors({})
    setModalOpen(true)
  }

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setCompressing(true)
    try {
      const result = await compressProductImage(file, {
        maxDimension: 600,
        quality: 0.8,
        cropSquare: true,
      })
      setForm((prev) => ({ ...prev, imageUrl: result.dataUrl }))
      showToast(`Imagen optimizada (${result.compressedSizeKb} KB)`, 'info')
    } catch {
      showToast('No se pudo procesar la imagen', 'error')
    } finally {
      setCompressing(false)
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const nextErrors: ProductFormErrors = {}
    const priceNum = Number(numFields.price)
    const costNum = numFields.cost.trim() === '' ? 0 : Number(numFields.cost)
    const promoNum = numFields.promoPrice.trim() === '' ? undefined : Number(numFields.promoPrice)
    const wholesaleNum =
      numFields.wholesalePrice.trim() === '' ? undefined : Number(numFields.wholesalePrice)
    const wholesaleMinNum =
      numFields.wholesaleMinQty.trim() === '' ? undefined : Number(numFields.wholesaleMinQty)
    const hasVariants = variantDrafts.length > 0
    const stockNum = hasVariants
      ? variantDrafts.reduce((acc, v) => acc + Math.max(0, Math.floor(Number(v.stock) || 0)), 0)
      : numFields.stock.trim() === ''
        ? -1
        : Number(numFields.stock)
    const minStockNum = numFields.minStock.trim() === '' ? 0 : Number(numFields.minStock)
    const maxStockNum = numFields.maxStock.trim() === '' ? undefined : Number(numFields.maxStock)

    if (!form.name.trim()) {
      nextErrors.name = 'Ingresa el nombre del artículo.'
    }
    if (numFields.price.trim() === '' || Number.isNaN(priceNum) || priceNum <= 0) {
      nextErrors.price = 'Ingresa un precio de venta mayor a 0.'
    }
    if (Number.isNaN(costNum) || costNum < 0) {
      nextErrors.cost = 'El costo no puede ser negativo.'
    }
    if (promoNum !== undefined) {
      if (Number.isNaN(promoNum) || promoNum <= 0) {
        nextErrors.promoPrice = 'El precio promocional debe ser mayor a 0.'
      } else if (!Number.isNaN(priceNum) && priceNum > 0 && promoNum >= priceNum) {
        nextErrors.promoPrice = 'La oferta debe ser menor al precio regular.'
      }
    }
    if (wholesaleNum !== undefined) {
      if (Number.isNaN(wholesaleNum) || wholesaleNum <= 0) {
        nextErrors.wholesalePrice = 'Ingresa un precio mayorista válido.'
      }
      if (wholesaleMinNum === undefined || Number.isNaN(wholesaleMinNum) || wholesaleMinNum < 2) {
        nextErrors.wholesaleMinQty = 'Indica una cantidad mínima (2 o más).'
      }
    } else if (wholesaleMinNum !== undefined && !Number.isNaN(wholesaleMinNum) && wholesaleMinNum > 0) {
      nextErrors.wholesalePrice = 'Ingresa el precio mayorista correspondiente.'
    }
    if (!hasVariants && (Number.isNaN(stockNum) || stockNum < 0)) {
      nextErrors.stock = 'Ingresa una existencia válida (0 o más).'
    }
    if (Number.isNaN(minStockNum) || minStockNum < 0) {
      nextErrors.minStock = 'Debe ser 0 o mayor.'
    }
    if (maxStockNum !== undefined) {
      if (Number.isNaN(maxStockNum) || maxStockNum < 0) {
        nextErrors.maxStock = 'Debe ser 0 o mayor.'
      } else if (!Number.isNaN(minStockNum) && maxStockNum < minStockNum) {
        nextErrors.maxStock = 'El stock máximo no puede ser menor al mínimo.'
      }
    }
    const imgTrim = form.imageUrl.trim()
    if (imgTrim && !imgTrim.startsWith('data:image/') && !/^https?:\/\/.+/.test(imgTrim)) {
      nextErrors.imageUrl = 'Ingresa una URL válida (https://...) o carga una foto.'
    }
    if (hasVariants) {
      const invalidVariant = variantDrafts.some(
        (v) => !v.name.trim() || v.stock.trim() === '' || Number.isNaN(Number(v.stock)) || Number(v.stock) < 0
      )
      if (invalidVariant) {
        nextErrors.variants = 'Cada variante debe tener un nombre y un stock válido (0 o más).'
      }
    }

    setFormErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      if (nextErrors.name || nextErrors.imageUrl) {
        setModalTab('general')
      } else if (
        nextErrors.price ||
        nextErrors.cost ||
        nextErrors.promoPrice ||
        nextErrors.wholesalePrice ||
        nextErrors.wholesaleMinQty
      ) {
        setModalTab('pricing')
      } else if (nextErrors.stock || nextErrors.minStock || nextErrors.maxStock) {
        setModalTab('inventory')
      } else if (nextErrors.variants) {
        setModalTab('variants')
      }
      return
    }

    const parsedVariants: ProductVariant[] = variantDrafts.map((v, idx) => ({
      id: v.id,
      name: v.name.trim(),
      sku: v.sku.trim() || `${form.sku.trim() || 'ART'}-V${idx + 1}`,
      barcode: v.barcode.trim() || undefined,
      cost: v.cost.trim() && Number(v.cost) > 0 ? Number(Number(v.cost).toFixed(2)) : undefined,
      price: v.price.trim() && Number(v.price) > 0 ? Number(Number(v.price).toFixed(2)) : undefined,
      stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
    }))

    const payload = {
      ...form,
      name: form.name.trim(),
      sku: form.sku.trim(),
      barcode: form.barcode?.trim() || undefined,
      brand: form.brand?.trim() || undefined,
      description: form.description?.trim() || undefined,
      supplier: form.supplier?.trim() || undefined,
      location: form.location?.trim() || undefined,
      imageUrl: imgTrim,
      price: Number(priceNum.toFixed(2)),
      promoPrice: promoNum !== undefined ? Number(promoNum.toFixed(2)) : undefined,
      wholesalePrice: wholesaleNum !== undefined ? Number(wholesaleNum.toFixed(2)) : undefined,
      wholesaleMinQty:
        wholesaleMinNum !== undefined ? Math.floor(wholesaleMinNum) : undefined,
      taxType: form.taxType || 'GRAVADO',
      cost: Number(costNum.toFixed(2)),
      stock: Math.floor(stockNum),
      minStock: Math.floor(minStockNum),
      maxStock: maxStockNum !== undefined ? Math.floor(maxStockNum) : undefined,
      variants: parsedVariants,
    }

    if (editingId) {
      updateProduct(editingId, payload)
      showToast('Ficha de producto actualizada')
    } else {
      addProduct(payload)
      showToast('Producto registrado en inventario')
    }
    setModalOpen(false)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="font-heading text-2xl font-bold tracking-tight">Inventario</h1>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="md"
            onClick={() => openExcelModal('import')}
            leftIcon={<UploadSimple className="w-3.5 h-3.5" />}
          >
            Importar Excel
          </Button>
          <Button
            variant="secondary"
            size="md"
            onClick={() => openExcelModal('export')}
            leftIcon={<DownloadSimple className="w-3.5 h-3.5" />}
          >
            Exportar Excel
          </Button>
          <Button
            variant="accent"
            size="md"
            onClick={openNew}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Nuevo artículo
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
            Referencias activas
          </p>
          <p className="font-mono-num text-2xl font-bold">
            {products.filter((p) => p.active).length}{' '}
            <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
              / {products.length}
            </span>
          </p>
        </div>
        <div className="p-4 space-y-1" style={{ borderColor: 'var(--border-subtle)' }}>
          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Unidades en tienda
          </p>
          <p className="font-mono-num text-2xl font-bold">{totalUnits}</p>
        </div>
        <div className="p-4 space-y-1" style={{ borderColor: 'var(--border-subtle)' }}>
          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Valorización en vitrina
          </p>
          <p className="font-mono-num text-2xl font-bold">
            {formatCurrency(totalValue, settings.currency)}
          </p>
          <p className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
            Costo: {formatCurrency(totalCostValue, settings.currency)} · Margen {marginPct}%
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setOnlyLowStock((prev) => !prev)
            setPage(1)
          }}
          className="p-4 space-y-1 text-left cursor-pointer transition-colors"
          style={
            onlyLowStock
              ? {
                  backgroundColor: 'var(--brand-accent-soft)',
                  borderColor: 'var(--border-subtle)',
                }
              : { borderColor: 'var(--border-subtle)' }
          }
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Reposición urgente
            </p>
            <span
              className="text-xs font-semibold"
              style={{ color: onlyLowStock ? 'var(--brand-accent-text)' : 'var(--brand-accent)' }}
            >
              {onlyLowStock ? 'Filtrando' : 'Filtrar'}
            </span>
          </div>
          <p
            className={cn(
              'font-mono-num text-2xl font-bold',
              lowStockCount > 0 && 'text-amber-700'
            )}
          >
            {lowStockCount}
          </p>
        </button>
      </div>

      {/* Filters + Sort + View Toggle */}
      {/* Filters & Category Toolbar */}
      {(() => {
        const activeFiltersCount =
          (selectedCategory !== 'Todas' ? 1 : 0) +
          (onlyLowStock ? 1 : 0) +
          (sortBy !== 'DEFAULT' ? 1 : 0) +
          (search.trim() !== '' ? 1 : 0)

        const resetFilters = () => {
          setSelectedCategory('Todas')
          setOnlyLowStock(false)
          setSortBy('DEFAULT')
          setSearch('')
          setPage(1)
        }

        const categoryRow = (
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {categories.map((cat) => {
              const active = selectedCategory === cat
              const count =
                cat === 'Todas'
                  ? products.length
                  : products.filter((p) => p.category === cat).length
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat)
                    setPage(1)
                  }}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs whitespace-nowrap border transition-colors cursor-pointer min-h-[34px] inline-flex items-center gap-2',
                    active ? 'font-semibold' : 'font-medium hover:bg-black/[0.02]'
                  )}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--brand-primary)',
                          color: 'var(--brand-on-primary)',
                          borderColor: 'var(--brand-primary)',
                        }
                      : {
                          backgroundColor: 'var(--bg-subtle)',
                          color: 'var(--text-secondary)',
                          borderColor: 'var(--border-subtle)',
                        }
                  }
                >
                  <span>{cat}</span>
                  <span
                    className="font-mono-num text-[11px] px-1.5 py-0.5 rounded-md leading-none"
                    style={{
                      backgroundColor: active ? 'rgba(255,255,255,0.18)' : 'var(--bg-muted)',
                      color: active ? '#ffffff' : 'var(--text-muted)',
                    }}
                  >
                    {count}
                  </span>
                </button>
              )
            })}
          </div>
        )

        const viewToggle = (
          <div
            className="inline-flex rounded-[6px] border p-0.5 min-h-[38px] items-center"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Vista de tarjetas"
              title="Vista de tarjetas"
              className="p-1.5 rounded-[4px] cursor-pointer transition-colors"
              style={
                viewMode === 'grid'
                  ? {
                      backgroundColor: 'var(--brand-primary)',
                      color: 'var(--brand-on-primary)',
                    }
                  : { color: 'var(--text-muted)' }
              }
            >
              <SquaresFour className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Vista de lista"
              title="Vista de lista"
              className="p-1.5 rounded-[4px] cursor-pointer transition-colors"
              style={
                viewMode === 'table'
                  ? {
                      backgroundColor: 'var(--brand-primary)',
                      color: 'var(--brand-on-primary)',
                    }
                  : { color: 'var(--text-muted)' }
              }
            >
              <ListBullets className="w-4 h-4" />
            </button>
          </div>
        )

        return (
          <FilterToolbar
            topRow={categoryRow}
            searchValue={search}
            onSearchChange={(val) => {
              setSearch(val)
              setPage(1)
            }}
            searchPlaceholder="Buscar por nombre, SKU, material o color..."
            searchAriaLabel="Filtrar inventario"
            rightSlot={viewToggle}
            activeFiltersCount={activeFiltersCount}
            onResetFilters={resetFilters}
            resultsSummary={
              activeFiltersCount > 0
                ? `${filtered.length} de ${products.length} artículos coinciden`
                : undefined
            }
          >
            <button
              type="button"
              onClick={() => {
                setOnlyLowStock((prev) => !prev)
                setPage(1)
              }}
              className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer min-h-[38px] inline-flex items-center gap-1.5 transition-colors"
              style={
                onlyLowStock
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
              <Warning className="w-3.5 h-3.5" />
              <span>Solo por reponer</span>
            </button>

            <SelectInput
              compact
              aria-label="Ordenar artículos"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as typeof sortBy)
                setPage(1)
              }}
              className="w-auto"
            >
              <option value="DEFAULT">Orden: Por defecto</option>
              <option value="LOW_STOCK">Orden: Menor stock</option>
              <option value="NAME_ASC">Orden: Nombre A–Z</option>
              <option value="PRICE_DESC">Orden: Mayor precio</option>
            </SelectInput>
          </FilterToolbar>
        )
      })()}

      {/* Content: DataGrid or Sortable DataTable + Pagination */}
      {viewMode === 'grid' ? (
        <DataGrid
          data={filtered}
          keyExtractor={(p) => p.id}
          columns={4}
          emptyTitle="Sin artículos en esta selección"
          emptyDescription="Cambia de categoría, limpia la búsqueda o registra una nueva pieza."
          pagination={{
            page,
            pageSize,
            onPageChange: setPage,
            onPageSizeChange: (nextSize) => {
              setPageSize(nextSize)
              setPage(1)
            },
            pageSizeOptions: [8, 12, 24],
            itemLabel: 'artículos',
          }}
          renderItem={(p) => {
            const outOfStock = p.stock === 0
            const lowStock = p.stock > 0 && p.stock <= p.minStock
            return (
              <div className={cn('panel overflow-hidden flex flex-col h-full', !p.active && 'opacity-70')}>
                <div className="module-head px-3 py-1.5 flex items-center justify-between gap-2 font-mono-num text-[11px]">
                  <span className="font-semibold truncate" style={{ color: 'var(--text-secondary)' }}>
                    {p.sku}
                  </span>
                  {outOfStock ? (
                    <span className="px-1.5 py-0.5 rounded-[3px] text-[10px] font-bold uppercase bg-red-600 text-white leading-none">
                      Agotado
                    </span>
                  ) : lowStock ? (
                    <span className="px-1.5 py-0.5 rounded-[3px] text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 inline-flex items-center gap-1 leading-none">
                      <Warning className="w-3 h-3" />
                      {p.stock} bajo
                    </span>
                  ) : (
                    <span className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                      {p.category}
                    </span>
                  )}
                </div>

                <div
                  className="aspect-[4/3] relative overflow-hidden border-b"
                  style={{
                    backgroundColor: 'var(--bg-muted)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {p.imageUrl ? (
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <Package className="w-8 h-8 opacity-40" />
                    </div>
                  )}
                  {!p.active && (
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-[4px] text-[11px] font-semibold bg-zinc-900/90 text-white">
                      Oculto en POS
                    </span>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold leading-snug line-clamp-2">{p.name}</h3>
                      <div
                        className="inline-flex items-center border overflow-hidden shrink-0"
                        style={{
                          borderRadius: 'var(--radius-control)',
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--bg-subtle)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleAdjustStock(p, -1)}
                          disabled={p.stock <= 0}
                          aria-label={`Restar stock a ${p.name}`}
                          className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center hover:bg-black/5 cursor-pointer touch-manipulation disabled:opacity-35"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2 font-mono-num text-xs font-bold">{p.stock}</span>
                        <button
                          type="button"
                          onClick={() => handleAdjustStock(p, 1)}
                          aria-label={`Sumar stock a ${p.name}`}
                          className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center hover:bg-black/5 cursor-pointer touch-manipulation"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                      {[p.presentation, p.color, p.sizeOrMeasure].filter(Boolean).join(' · ')}
                    </p>
                  </div>

                  <div
                    className="pt-3 border-t flex items-center justify-between gap-2"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div>
                      <p className="font-mono-num text-base font-bold" style={{ color: 'var(--brand-accent)' }}>
                        {formatCurrency(p.price, settings.currency)}
                      </p>
                      <p className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
                        Costo {formatCurrency(p.cost, settings.currency)}
                      </p>
                    </div>
                    {confirmDeleteId === p.id ? (
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            deleteProduct(p.id)
                            setConfirmDeleteId(null)
                            showToast('Artículo eliminado', 'info')
                          }}
                        >
                          Borrar
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          No
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            updateProduct(p.id, { active: !p.active })
                            showToast(p.active ? 'Oculto en POS' : 'Visible en POS', 'info')
                          }}
                          title={p.active ? 'Ocultar en POS' : 'Mostrar en POS'}
                          aria-label={p.active ? `Ocultar ${p.name} en POS` : `Mostrar ${p.name} en POS`}
                        >
                          {p.active ? <Eye className="w-3.5 h-3.5" /> : <EyeSlash className="w-3.5 h-3.5" />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openDuplicate(p)}
                          title="Duplicar artículo"
                          aria-label={`Duplicar ${p.name}`}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="secondary"
                          size="icon"
                          onClick={() => openEdit(p)}
                          aria-label={`Editar ${p.name}`}
                        >
                          <PencilSimple className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="danger-outline"
                          size="icon"
                          onClick={() => setConfirmDeleteId(p.id)}
                          aria-label={`Eliminar ${p.name}`}
                        >
                          <Trash className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          }}
        />
      ) : (
        <DataTable<Product>
          data={filtered}
          keyExtractor={(p) => p.id}
          emptyTitle="Sin artículos en esta selección"
          emptyDescription="Cambia de categoría, limpia la búsqueda o registra una nueva pieza."
          pagination={{
            page,
            pageSize,
            onPageChange: setPage,
            onPageSizeChange: (nextSize) => {
              setPageSize(nextSize)
              setPage(1)
            },
            pageSizeOptions: [8, 12, 24],
            itemLabel: 'artículos',
          }}
          columns={
            [
              {
                key: 'sku',
                header: 'SKU',
                sortable: true,
                sortValue: (p) => p.sku,
                cellClassName: 'font-mono-num whitespace-nowrap',
                render: (p) => (
                  <span style={{ color: 'var(--text-secondary)' }}>{p.sku}</span>
                ),
              },
              {
                key: 'name',
                header: 'Artículo',
                sortable: true,
                sortValue: (p) => p.name,
                render: (p) => (
                  <div className="flex items-center gap-3">
                    {p.imageUrl ? (
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        className="w-9 h-9 rounded-lg object-cover border shrink-0"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      />
                    ) : (
                      <div
                        className="w-9 h-9 rounded-lg border flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <Package className="w-4 h-4 opacity-50" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold truncate max-w-[260px]">{p.name}</p>
                      <p
                        className="text-[11px] truncate max-w-[260px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {[p.color, p.material, p.sizeOrMeasure].filter(Boolean).join(' · ') ||
                          'Sin especificaciones'}
                      </p>
                    </div>
                  </div>
                ),
              },
              {
                key: 'category',
                header: 'Categoría',
                sortable: true,
                sortValue: (p) => p.category,
                cellClassName: 'whitespace-nowrap',
                render: (p) => p.category,
              },
              {
                key: 'presentation',
                header: 'Formato',
                cellClassName: 'whitespace-nowrap',
                render: (p) => (
                  <span style={{ color: 'var(--text-secondary)' }}>{p.presentation}</span>
                ),
              },
              {
                key: 'cost',
                header: 'Costo',
                align: 'right',
                sortable: true,
                sortValue: (p) => p.cost,
                cellClassName: 'font-mono-num whitespace-nowrap',
                render: (p) => (
                  <span style={{ color: 'var(--text-muted)' }}>
                    {formatCurrency(p.cost, settings.currency)}
                  </span>
                ),
              },
              {
                key: 'price',
                header: 'P. Venta',
                align: 'right',
                sortable: true,
                sortValue: (p) => p.price,
                cellClassName: 'font-mono-num font-bold whitespace-nowrap',
                render: (p) => formatCurrency(p.price, settings.currency),
              },
              {
                key: 'stock',
                header: 'Stock',
                align: 'right',
                sortable: true,
                sortValue: (p) => p.stock,
                cellClassName: 'font-mono-num whitespace-nowrap',
                render: (p) => {
                  const low = p.stock > 0 && p.stock <= p.minStock
                  return (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAdjustStock(p, -1)}
                        disabled={p.stock <= 0}
                        aria-label={`Restar stock a ${p.name}`}
                        className="w-8 h-8 rounded-md border flex items-center justify-center hover:bg-black/5 cursor-pointer disabled:opacity-35"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full font-semibold min-w-[28px] text-center',
                          p.stock === 0
                            ? 'bg-red-100 text-red-800'
                            : low
                              ? 'bg-amber-100 text-amber-900'
                              : ''
                        )}
                      >
                        {p.stock}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAdjustStock(p, 1)}
                        aria-label={`Sumar stock a ${p.name}`}
                        className="w-8 h-8 rounded-md border flex items-center justify-center hover:bg-black/5 cursor-pointer"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )
                },
              },
              {
                key: 'actions',
                header: 'Acciones',
                align: 'right',
                cellClassName: 'whitespace-nowrap',
                render: (p) =>
                  confirmDeleteId === p.id ? (
                    <div className="inline-flex items-center gap-1">
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          deleteProduct(p.id)
                          setConfirmDeleteId(null)
                          showToast('Artículo eliminado', 'info')
                        }}
                      >
                        Borrar
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        No
                      </Button>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          updateProduct(p.id, { active: !p.active })
                          showToast(p.active ? 'Oculto en POS' : 'Visible en POS', 'info')
                        }}
                        title={p.active ? 'Ocultar en POS' : 'Mostrar en POS'}
                        aria-label={p.active ? `Ocultar ${p.name} en POS` : `Mostrar ${p.name} en POS`}
                      >
                        {p.active ? <Eye className="w-3.5 h-3.5" /> : <EyeSlash className="w-3.5 h-3.5" />}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openDuplicate(p)}
                        title="Duplicar artículo"
                        aria-label={`Duplicar ${p.name}`}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="secondary"
                        size="icon"
                        onClick={() => openEdit(p)}
                        aria-label={`Editar ${p.name}`}
                      >
                        <PencilSimple className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="danger-outline"
                        size="icon"
                        onClick={() => setConfirmDeleteId(p.id)}
                        aria-label={`Eliminar ${p.name}`}
                      >
                        <Trash className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ),
              },
            ] satisfies DataTableColumn<Product>[]
          }
        />
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
        labelledBy="catalog-modal-title"
        noPadding
      >
        <ModalHeader
          id="catalog-modal-title"
          title={editingId ? 'Editar ficha de artículo' : 'Registrar nuevo artículo'}
          subtitle="Completa lo esencial o añade proveedor, ubicación y variantes."
          onClose={() => setModalOpen(false)}
        />

        {/* Modal Tabs */}
        <div
          role="tablist"
          aria-label="Secciones de la ficha de artículo"
          className="px-5 sm:px-6 py-2.5 flex items-center gap-1.5 border-b overflow-x-auto shrink-0"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}
        >
          {(
            [
              {
                id: 'general' as const,
                label: 'General',
                icon: Package,
                hasError: Boolean(formErrors.name || formErrors.imageUrl),
              },
              {
                id: 'pricing' as const,
                label: 'Precios e IGV',
                icon: Tag,
                hasError: Boolean(
                  formErrors.price ||
                    formErrors.cost ||
                    formErrors.promoPrice ||
                    formErrors.wholesalePrice ||
                    formErrors.wholesaleMinQty
                ),
              },
              {
                id: 'inventory' as const,
                label: 'Inventario y Proveedor',
                icon: Cube,
                hasError: Boolean(
                  formErrors.stock || formErrors.minStock || formErrors.maxStock
                ),
              },
              {
                id: 'variants' as const,
                label:
                  variantDrafts.length > 0
                    ? `Variantes (${variantDrafts.length})`
                    : 'Variantes',
                icon: Stack,
                hasError: Boolean(formErrors.variants),
              },
            ] satisfies {
              id: ModalTab
              label: string
              icon: typeof Package
              hasError: boolean
            }[]
          ).map((tab) => {
            const Icon = tab.icon
            const active = modalTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setModalTab(tab.id)}
                className={cn(
                  'relative inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer',
                  active ? 'shadow-xs' : 'hover:bg-black/[0.04]'
                )}
                style={
                  active
                    ? {
                        backgroundColor: 'var(--brand-accent)',
                        color: '#fff',
                      }
                    : {
                        color: 'var(--text-secondary)',
                        backgroundColor: 'var(--bg-subtle)',
                      }
                }
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.hasError && (
                  <span
                    className="w-2 h-2 rounded-full bg-red-500 ring-2 ring-white"
                    title="Hay campos por corregir en esta pestaña"
                  />
                )}
              </button>
            )
          })}
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 min-h-0">
          <ModalBody className="space-y-5">
          {/* TAB 1: GENERAL */}
          {modalTab === 'general' && (
            <div className="space-y-4">
              {/* Photo & Image URL */}
              <div className="flex items-start gap-4">
                <div
                  className="w-20 h-20 rounded-xl border overflow-hidden shrink-0 flex items-center justify-center mt-1"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg-subtle)',
                  }}
                >
                  {form.imageUrl ? (
                    <img
                      src={form.imageUrl}
                      alt="Vista previa"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Package className="w-6 h-6 opacity-40" />
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <label
                      className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer hover:bg-black/[0.03] min-h-[38px]"
                      style={{ borderColor: 'var(--border-strong)' }}
                    >
                      <UploadSimple className="w-3.5 h-3.5" />
                      <span>{compressing ? 'Comprimiendo...' : 'Cargar fotografía'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </label>
                    {form.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, imageUrl: '' })}
                        className="text-xs font-medium text-red-700 hover:underline cursor-pointer"
                      >
                        Quitar foto
                      </button>
                    )}
                  </div>
                  <FormField
                    id="prod-img-url"
                    label="URL de imagen"
                    optional
                    error={formErrors.imageUrl}
                  >
                    {(a11y) => (
                      <TextInput
                        {...a11y}
                        compact
                        type="url"
                        inputMode="url"
                        value={form.imageUrl}
                        onChange={(e) => {
                          setForm({ ...form, imageUrl: e.target.value })
                          if (formErrors.imageUrl) {
                            setFormErrors((prev) => ({ ...prev, imageUrl: undefined }))
                          }
                        }}
                        placeholder="https://... (o sube una foto arriba)"
                      />
                    )}
                  </FormField>
                </div>
              </div>

              <div
                className="pt-4 border-t grid grid-cols-1 sm:grid-cols-2 gap-3.5"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <FormField
                  id="prod-name"
                  label="Nombre del artículo"
                  required
                  error={formErrors.name}
                  className="sm:col-span-2"
                >
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      value={form.name}
                      onChange={(e) => {
                        setForm({ ...form, name: e.target.value })
                        if (formErrors.name) setFormErrors((prev) => ({ ...prev, name: undefined }))
                      }}
                      placeholder="Ej. Aretes Argolla / Vaso Cristal Ámbar"
                    />
                  )}
                </FormField>

                <FormField id="prod-cat" label="Categoría">
                  {(a11y) => (
                    <SelectInput
                      {...a11y}
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                    >
                      {settings.categories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </SelectInput>
                  )}
                </FormField>

                <FormField id="prod-pres" label="Formato de venta">
                  {(a11y) => (
                    <SelectInput
                      {...a11y}
                      value={form.presentation}
                      onChange={(e) => setForm({ ...form, presentation: e.target.value })}
                    >
                      {PRESENTATIONS.map((pr) => (
                        <option key={pr} value={pr}>
                          {pr}
                        </option>
                      ))}
                    </SelectInput>
                  )}
                </FormField>

                <FormField id="prod-sku" label="Código SKU" optional>
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      value={form.sku}
                      onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })}
                      placeholder="ART-001"
                      className="font-mono-num uppercase"
                    />
                  )}
                </FormField>

                <FormField
                  id="prod-barcode"
                  label="Código de barras (EAN / UPC)"
                  optional
                  rightLabel={
                    <button
                      type="button"
                      onClick={generateBarcode}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold hover:underline cursor-pointer"
                      style={{ color: 'var(--brand-accent)' }}
                    >
                      <Hash className="w-3 h-3" />
                      Generar
                    </button>
                  }
                >
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      value={form.barcode || ''}
                      onChange={(e) => setForm({ ...form, barcode: e.target.value.trim() })}
                      placeholder="7751234567890"
                      leftAddon={<Barcode className="w-3.5 h-3.5" />}
                      className="font-mono-num"
                    />
                  )}
                </FormField>

                <FormField id="prod-brand" label="Marca / Colección" optional>
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      value={form.brand || ''}
                      onChange={(e) => setForm({ ...form, brand: e.target.value })}
                      placeholder="Ej. Atelier Gold, Línea Verano..."
                    />
                  )}
                </FormField>

                <FormField id="prod-color" label="Color / Acabado" optional>
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      value={form.color}
                      onChange={(e) => setForm({ ...form, color: e.target.value })}
                      placeholder="Dorado, Ámbar, Marfil..."
                    />
                  )}
                </FormField>

                <FormField id="prod-mat" label="Material" optional>
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      value={form.material}
                      onChange={(e) => setForm({ ...form, material: e.target.value })}
                      placeholder="Acero, Cerámica, Vidrio..."
                    />
                  )}
                </FormField>

                <FormField id="prod-measure" label="Medida / Capacidad" optional>
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      value={form.sizeOrMeasure}
                      onChange={(e) => setForm({ ...form, sizeOrMeasure: e.target.value })}
                      placeholder="45 cm, 320 ml, 26 cm..."
                    />
                  )}
                </FormField>

                <FormField
                  id="prod-desc"
                  label="Descripción / Notas internas"
                  optional
                  hint="Cuidados del material, empaque de regalo, fragilidad u observaciones."
                  className="sm:col-span-2"
                >
                  {(a11y) => (
                    <TextareaInput
                      {...a11y}
                      rows={2}
                      value={form.description || ''}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      placeholder="Ej. Incluye cajita de terciopelo. Embalar con papel burbuja."
                    />
                  )}
                </FormField>
              </div>
            </div>
          )}

          {/* TAB 2: PRECIOS E IGV */}
          {modalTab === 'pricing' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Precios de venta y rentabilidad
                </span>
                {Number(numFields.price) > 0 && Number(numFields.cost) >= 0 && (
                  <span className="font-mono-num text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                    Margen:{' '}
                    {formatCurrency(
                      Math.max(0, Number(numFields.price) - (Number(numFields.cost) || 0)),
                      settings.currency
                    )}{' '}
                    (
                    {Math.round(
                      ((Number(numFields.price) - (Number(numFields.cost) || 0)) /
                        Number(numFields.price)) *
                        100
                    )}
                    %)
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <FormField
                  id="prod-price"
                  label="Precio de venta regular"
                  required
                  error={formErrors.price}
                >
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      value={numFields.price}
                      onChange={(e) => {
                        setNumFields((prev) => ({ ...prev, price: e.target.value }))
                        if (formErrors.price) setFormErrors((prev) => ({ ...prev, price: undefined }))
                      }}
                      placeholder="0.00"
                      leftAddon={currencySymbol}
                      className="font-mono-num font-bold"
                    />
                  )}
                </FormField>

                <FormField id="prod-cost" label="Costo unitario" optional error={formErrors.cost}>
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      value={numFields.cost}
                      onChange={(e) => {
                        setNumFields((prev) => ({ ...prev, cost: e.target.value }))
                        if (formErrors.cost) setFormErrors((prev) => ({ ...prev, cost: undefined }))
                      }}
                      placeholder="0.00"
                      leftAddon={currencySymbol}
                      className="font-mono-num"
                    />
                  )}
                </FormField>

                <FormField
                  id="prod-promo-price"
                  label="Precio promocional / Oferta"
                  optional
                  error={formErrors.promoPrice}
                  rightLabel={
                    Number(numFields.promoPrice) > 0 &&
                    Number(numFields.price) > Number(numFields.promoPrice) ? (
                      <span className="font-mono-num font-semibold text-amber-700">
                        -{Math.round((1 - Number(numFields.promoPrice) / Number(numFields.price)) * 100)}%
                      </span>
                    ) : undefined
                  }
                >
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      value={numFields.promoPrice}
                      onChange={(e) => {
                        setNumFields((prev) => ({ ...prev, promoPrice: e.target.value }))
                        if (formErrors.promoPrice) {
                          setFormErrors((prev) => ({ ...prev, promoPrice: undefined }))
                        }
                      }}
                      placeholder="0.00"
                      leftAddon={currencySymbol}
                      className="font-mono-num"
                    />
                  )}
                </FormField>

                <FormField id="prod-tax-type" label="Afectación tributaria (IGV)">
                  {(a11y) => (
                    <SelectInput
                      {...a11y}
                      value={form.taxType || 'GRAVADO'}
                      onChange={(e) =>
                        setForm({ ...form, taxType: e.target.value as TaxAffectation })
                      }
                    >
                      {TAX_OPTIONS.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </SelectInput>
                  )}
                </FormField>
              </div>

              <div
                className="pt-4 border-t space-y-3"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <h3 className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Precio por mayor (Mayorista)
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Se aplica automáticamente en el POS cuando la cantidad alcanza el mínimo configurado.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <FormField
                    id="prod-wholesale-price"
                    label="Precio unitario mayorista"
                    optional
                    error={formErrors.wholesalePrice}
                  >
                    {(a11y) => (
                      <TextInput
                        {...a11y}
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0"
                        value={numFields.wholesalePrice}
                        onChange={(e) => {
                          setNumFields((prev) => ({ ...prev, wholesalePrice: e.target.value }))
                          if (formErrors.wholesalePrice) {
                            setFormErrors((prev) => ({ ...prev, wholesalePrice: undefined }))
                          }
                        }}
                        placeholder="0.00"
                        leftAddon={currencySymbol}
                        className="font-mono-num"
                      />
                    )}
                  </FormField>

                  <FormField
                    id="prod-wholesale-min"
                    label="Cantidad mínima mayorista"
                    optional
                    error={formErrors.wholesaleMinQty}
                  >
                    {(a11y) => (
                      <TextInput
                        {...a11y}
                        type="number"
                        inputMode="numeric"
                        min="2"
                        step="1"
                        value={numFields.wholesaleMinQty}
                        onChange={(e) => {
                          setNumFields((prev) => ({ ...prev, wholesaleMinQty: e.target.value }))
                          if (formErrors.wholesaleMinQty) {
                            setFormErrors((prev) => ({ ...prev, wholesaleMinQty: undefined }))
                          }
                        }}
                        placeholder="Ej. 6 o 12"
                        className="font-mono-num"
                      />
                    )}
                  </FormField>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: INVENTARIO Y PROVEEDOR */}
          {modalTab === 'inventory' && (
            <div className="space-y-4">
              {variantDrafts.length > 0 && (
                <div
                  className="p-3 rounded-xl border text-xs flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <span>
                    Este artículo tiene <strong>{variantDrafts.length} variantes</strong>. La
                    existencia total (
                    <strong className="font-mono-num">
                      {variantDrafts.reduce(
                        (acc, v) => acc + Math.max(0, Math.floor(Number(v.stock) || 0)),
                        0
                      )}
                    </strong>
                    ) se calcula desde la pestaña Variantes.
                  </span>
                  <button
                    type="button"
                    onClick={() => setModalTab('variants')}
                    className="font-semibold underline shrink-0 cursor-pointer"
                    style={{ color: 'var(--brand-accent)' }}
                  >
                    Editar stock
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <FormField
                  id="prod-stock"
                  label="Existencia actual"
                  required={variantDrafts.length === 0}
                  error={formErrors.stock}
                >
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="1"
                      disabled={variantDrafts.length > 0}
                      value={
                        variantDrafts.length > 0
                          ? String(
                              variantDrafts.reduce(
                                (acc, v) => acc + Math.max(0, Math.floor(Number(v.stock) || 0)),
                                0
                              )
                            )
                          : numFields.stock
                      }
                      onChange={(e) => {
                        setNumFields((prev) => ({ ...prev, stock: e.target.value }))
                        if (formErrors.stock) setFormErrors((prev) => ({ ...prev, stock: undefined }))
                      }}
                      placeholder="0"
                      className="font-mono-num font-bold"
                    />
                  )}
                </FormField>

                <FormField
                  id="prod-min"
                  label="Stock mínimo (alerta)"
                  error={formErrors.minStock}
                >
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="1"
                      value={numFields.minStock}
                      onChange={(e) => {
                        setNumFields((prev) => ({ ...prev, minStock: e.target.value }))
                        if (formErrors.minStock) {
                          setFormErrors((prev) => ({ ...prev, minStock: undefined }))
                        }
                      }}
                      placeholder="3"
                      className="font-mono-num"
                    />
                  )}
                </FormField>

                <FormField
                  id="prod-max"
                  label="Stock máximo"
                  optional
                  error={formErrors.maxStock}
                >
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="1"
                      value={numFields.maxStock}
                      onChange={(e) => {
                        setNumFields((prev) => ({ ...prev, maxStock: e.target.value }))
                        if (formErrors.maxStock) {
                          setFormErrors((prev) => ({ ...prev, maxStock: undefined }))
                        }
                      }}
                      placeholder="Ej. 50"
                      className="font-mono-num"
                    />
                  )}
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <FormField id="prod-supplier" label="Proveedor" optional>
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      value={form.supplier || ''}
                      onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                      placeholder="Ej. Importadora Lima SAC"
                    />
                  )}
                </FormField>

                <FormField id="prod-location" label="Ubicación en tienda / almacén" optional>
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      value={form.location || ''}
                      onChange={(e) => setForm({ ...form, location: e.target.value })}
                      placeholder="Ej. Vitrina A2, Estante 3"
                    />
                  )}
                </FormField>
              </div>

              <div
                className="p-3.5 rounded-xl border flex items-center justify-between gap-4"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                <div>
                  <p className="text-xs font-semibold">Disponible en Punto de Venta (POS)</p>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Si se desactiva, el artículo queda oculto en el POS sin perder su historial.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label="Disponible en Punto de Venta"
                  aria-checked={form.active}
                  onClick={() => setForm((prev) => ({ ...prev, active: !prev.active }))}
                  className={cn(
                    'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer',
                    form.active ? 'bg-emerald-600' : 'bg-stone-300'
                  )}
                >
                  <span
                    className={cn(
                      'inline-block h-4 w-4 transform rounded-full bg-white transition-transform',
                      form.active ? 'translate-x-6' : 'translate-x-1'
                    )}
                  />
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: VARIANTES */}
          {modalTab === 'variants' && (
            <div className="space-y-3.5">
              {/* Matrix Generator */}
              <div
                className="p-3 rounded-lg border space-y-2.5"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      Generador rápido por atributos
                    </h3>
                    <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Separa valores con coma para crear todas las combinaciones con su SKU.
                    </p>
                  </div>
                  <Button type="button" variant="secondary" size="sm" onClick={addVariantRow}>
                    <Plus className="w-3.5 h-3.5" />
                    Fila manual
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2.5 items-end">
                  <FormField label="Atributo 1 (ej. Color / Material)">
                    {(a11y) => (
                      <TextInput
                        {...a11y}
                        compact
                        value={attr1Values}
                        onChange={(e) => setAttr1Values(e.target.value)}
                        placeholder="Dorado, Plateado, Rose"
                      />
                    )}
                  </FormField>
                  <FormField label="Atributo 2 (Talla / Medida)" optional>
                    {(a11y) => (
                      <TextInput
                        {...a11y}
                        compact
                        value={attr2Values}
                        onChange={(e) => setAttr2Values(e.target.value)}
                        placeholder="6, 7, 8"
                      />
                    )}
                  </FormField>
                  <Button
                    type="button"
                    variant="accent"
                    size="sm"
                    disabled={!attr1Values.trim() && !attr2Values.trim()}
                    onClick={generateVariantMatrix}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Generar
                  </Button>
                </div>
              </div>

              {formErrors.variants && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {formErrors.variants}
                </p>
              )}

              {variantDrafts.length === 0 ? (
                <div
                  className="p-5 rounded-xl border border-dashed text-center space-y-2"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <Stack className="w-5 h-5 mx-auto opacity-40" />
                  <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    Sin variantes configuradas
                  </p>
                  <p className="text-[11px] max-w-sm mx-auto" style={{ color: 'var(--text-muted)' }}>
                    Usa el generador de arriba para combinar colores y tallas, o agrega una fila manual.
                  </p>
                </div>
              ) : (
                <>
                  {/* Bulk Apply Bar */}
                  <div
                    className="p-2.5 rounded-xl border flex flex-wrap items-center gap-2"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <span className="text-[11px] font-semibold mr-1" style={{ color: 'var(--text-muted)' }}>
                      Aplicar a todas:
                    </span>
                    <div className="w-24">
                      <TextInput
                        compact
                        type="number"
                        step="0.01"
                        min="0"
                        value={bulkVariant.cost}
                        onChange={(e) => setBulkVariant((p) => ({ ...p, cost: e.target.value }))}
                        placeholder={`Costo ${currencySymbol}`}
                        className="font-mono-num"
                      />
                    </div>
                    <div className="w-24">
                      <TextInput
                        compact
                        type="number"
                        step="0.01"
                        min="0"
                        value={bulkVariant.price}
                        onChange={(e) => setBulkVariant((p) => ({ ...p, price: e.target.value }))}
                        placeholder={`Venta ${currencySymbol}`}
                        className="font-mono-num"
                      />
                    </div>
                    <div className="w-20">
                      <TextInput
                        compact
                        type="number"
                        step="1"
                        min="0"
                        value={bulkVariant.stock}
                        onChange={(e) => setBulkVariant((p) => ({ ...p, stock: e.target.value }))}
                        placeholder="Stock"
                        className="font-mono-num"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={
                        bulkVariant.cost.trim() === '' &&
                        bulkVariant.price.trim() === '' &&
                        bulkVariant.stock.trim() === ''
                      }
                      onClick={applyBulkToVariants}
                    >
                      Aplicar
                    </Button>
                  </div>

                  {/* Compact Variant Table */}
                  <div
                    className="rounded-xl border overflow-hidden"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="max-h-[260px] overflow-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead
                          className="sticky top-0 z-10 text-[11px] font-semibold border-b"
                          style={{
                            backgroundColor: 'var(--bg-subtle)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          <tr>
                            <th className="py-2 px-2.5">Variante *</th>
                            <th className="py-2 px-2">SKU</th>
                            <th className="py-2 px-2">Cód. Barras</th>
                            <th className="py-2 px-2 w-20">Costo</th>
                            <th className="py-2 px-2 w-20">Venta</th>
                            <th className="py-2 px-2 w-16">Stock *</th>
                            <th className="py-2 px-2 w-9"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                          {variantDrafts.map((v, idx) => (
                            <tr key={v.id}>
                              <td className="p-1.5 min-w-[130px]">
                                <TextInput
                                  compact
                                  value={v.name}
                                  onChange={(e) => updateVariantRow(v.id, { name: e.target.value })}
                                  placeholder="Dorado · 7"
                                />
                              </td>
                              <td className="p-1.5 min-w-[105px]">
                                <TextInput
                                  compact
                                  value={v.sku}
                                  onChange={(e) =>
                                    updateVariantRow(v.id, { sku: e.target.value.toUpperCase() })
                                  }
                                  placeholder="ART-V1"
                                  className="font-mono-num uppercase"
                                />
                              </td>
                              <td className="p-1.5 min-w-[115px]">
                                <TextInput
                                  compact
                                  value={v.barcode}
                                  onChange={(e) =>
                                    updateVariantRow(v.id, { barcode: e.target.value.trim() })
                                  }
                                  placeholder="Opcional"
                                  className="font-mono-num"
                                />
                              </td>
                              <td className="p-1.5">
                                <TextInput
                                  compact
                                  type="number"
                                  inputMode="decimal"
                                  step="0.01"
                                  min="0"
                                  value={v.cost}
                                  onChange={(e) => updateVariantRow(v.id, { cost: e.target.value })}
                                  placeholder="Hereda"
                                  className="font-mono-num"
                                />
                              </td>
                              <td className="p-1.5">
                                <TextInput
                                  compact
                                  type="number"
                                  inputMode="decimal"
                                  step="0.01"
                                  min="0"
                                  value={v.price}
                                  onChange={(e) => updateVariantRow(v.id, { price: e.target.value })}
                                  placeholder="Hereda"
                                  className="font-mono-num"
                                />
                              </td>
                              <td className="p-1.5">
                                <TextInput
                                  compact
                                  type="number"
                                  inputMode="numeric"
                                  min="0"
                                  step="1"
                                  value={v.stock}
                                  onChange={(e) => updateVariantRow(v.id, { stock: e.target.value })}
                                  placeholder="0"
                                  className="font-mono-num font-bold"
                                />
                              </td>
                              <td className="p-1.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => removeVariantRow(v.id)}
                                  aria-label={`Eliminar variante ${idx + 1}`}
                                  className="p-1.5 rounded-md text-red-600 hover:bg-red-50 cursor-pointer"
                                >
                                  <Trash className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}

              {variantDrafts.length > 0 && (
                <div
                  className="pt-2 border-t flex items-center justify-between text-xs"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                >
                  <span>Total variantes: {variantDrafts.length}</span>
                  <span className="font-mono-num font-semibold">
                    Stock total:{' '}
                    {variantDrafts.reduce(
                      (acc, v) => acc + Math.max(0, Math.floor(Number(v.stock) || 0)),
                      0
                    )}{' '}
                    uds.
                  </span>
                </div>
              )}
            </div>
          )}

          </ModalBody>

          <ModalFooter>
            <Button type="button" variant="secondary" size="md" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="accent" size="md">
              {editingId ? 'Guardar cambios' : 'Registrar artículo'}
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      <InventoryExcelModal
        open={excelModalOpen}
        initialTab={excelModalTab}
        onClose={() => setExcelModalOpen(false)}
        filteredProducts={filtered}
      />
    </div>
  )
}
