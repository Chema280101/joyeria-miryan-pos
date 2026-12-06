import { useMemo, useState } from 'react'
import {
  ArrowCounterClockwise,
  Check,
  CreditCard,
  DiamondsFour,
  Eye,
  Funnel,
  Layout,
  MagnifyingGlass,
  Package,
  Plus,
  Receipt,
  Sparkle,
  Storefront,
  Trash,
} from '@phosphor-icons/react'
import {
  DEFAULT_COMPONENT_STYLES,
  useBoutiqueStore,
  type ComponentStyleConfig,
  type SinglePaymentMethod,
} from '@/store/useBoutiqueStore'
import { Button, type ButtonSize, type ButtonVariant } from '@/components/ui/Button'
import { DataGrid } from '@/components/ui/DataGrid'
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable'
import { FilterToolbar } from '@/components/ui/FilterToolbar'
import { FormField, SearchInput, SelectInput, TextInput } from '@/components/ui/FormField'
import { Modal } from '@/components/ui/Modal'
import { Pagination } from '@/components/ui/Pagination'
import { PaymentBrandIcon } from '@/components/ui/PaymentBrandIcon'
import { cn, formatCurrency } from '@/lib/utils'

interface SampleProduct {
  id: string
  sku: string
  name: string
  category: string
  stock: number
  price: number
}

const SAMPLE_PRODUCTS: SampleProduct[] = [
  { id: '1', sku: 'XP-1042', name: 'Aretes Argolla Oro Rosa Xuping', category: 'Aretes', stock: 18, price: 38.0 },
  { id: '2', sku: 'XP-1089', name: 'Collar Corazón Circonia', category: 'Collares', stock: 7, price: 54.0 },
  { id: '3', sku: 'XP-1120', name: 'Pulsera Eslabón Fino 18k', category: 'Pulseras', stock: 24, price: 42.5 },
  { id: '4', sku: 'HG-2015', name: 'Juego de 6 Vasos Cristal Tallado', category: 'Hogar', stock: 4, price: 89.0 },
  { id: '5', sku: 'XP-1154', name: 'Anillo Solitario Pavé', category: 'Anillos', stock: 12, price: 35.0 },
  { id: '6', sku: 'HG-2044', name: 'Plato Tendido Porcelana Marfil', category: 'Hogar', stock: 30, price: 28.0 },
]

const PRESETS: {
  id: string
  label: string
  summary: string
  config: ComponentStyleConfig
}[] = [
  {
    id: 'vitrina-joya',
    label: 'Vitrina Joya',
    summary: 'Bisel sutil, sombra de vitrina y radios equilibrados',
    config: {
      buttonFinish: 'beveled-jewel',
      surfaceDepth: 'elevated-showcase',
      radiusScale: 'balanced',
      inputStyle: 'framed',
      tableStyle: 'lined',
      modalStyle: 'backdrop-blur',
      paginationStyle: 'numbers',
    },
  },
  {
    id: 'reticula-densa',
    label: 'Retícula Densa',
    summary: 'Bordes arquitectónicos nítidos y geometría afilada',
    config: {
      buttonFinish: 'architectural',
      surfaceDepth: 'crisp-hairline',
      radiusScale: 'sharp',
      inputStyle: 'framed',
      tableStyle: 'zebra',
      modalStyle: 'dimmed',
      paginationStyle: 'pill-bar',
    },
  },
  {
    id: 'editorial-suave',
    label: 'Editorial Suave',
    summary: 'Trazos limpios sin sombra, campos tintados y radios amplios',
    config: {
      buttonFinish: 'minimal-flat',
      surfaceDepth: 'editorial-flat',
      radiusScale: 'soft',
      inputStyle: 'tinted',
      tableStyle: 'spacious',
      modalStyle: 'glass-sheet',
      paginationStyle: 'compact-arrows',
    },
  },
]

function OptionSegmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string; hint?: string }[]
  onChange: (next: T) => void
}) {
  return (
    <div className="space-y-1.5">
      <span className="block text-[11px] font-semibold uppercase tracking-[0.04em]" style={{ color: 'var(--text-muted)' }}>
        {label}
      </span>
      <div
        className="inline-flex flex-wrap p-1 border gap-1"
        style={{
          backgroundColor: 'var(--bg-subtle)',
          borderColor: 'var(--border-subtle)',
          borderRadius: 'var(--radius-control)',
        }}
      >
        {options.map((opt) => {
          const active = opt.value === value
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              title={opt.hint}
              className={cn(
                'px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5',
                active ? 'shadow-xs' : 'hover:bg-black/[0.04]'
              )}
              style={{
                borderRadius: 'calc(var(--radius-control) - 2px)',
                backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                color: active ? 'var(--brand-accent-text)' : 'var(--text-secondary)',
                border: active ? '1px solid var(--border-strong)' : '1px solid transparent',
              }}
            >
              {active && <Check className="w-3.5 h-3.5 shrink-0" weight="bold" />}
              <span>{opt.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function ComponentStudioPage() {
  const { settings, updateSettings, showToast } = useBoutiqueStore()
  const styles: ComponentStyleConfig = {
    ...DEFAULT_COMPONENT_STYLES,
    ...(settings.componentStyles ?? {}),
  }

  const updateStyle = <K extends keyof ComponentStyleConfig>(key: K, val: ComponentStyleConfig[K]) => {
    updateSettings({
      componentStyles: {
        ...styles,
        [key]: val,
      },
    })
  }

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    updateSettings({ componentStyles: preset.config })
    showToast(`Estilo "${preset.label}" aplicado a toda la tienda`)
  }

  const resetDefaults = () => {
    updateSettings({ componentStyles: DEFAULT_COMPONENT_STYLES })
    showToast('Estilos restablecidos al predeterminado')
  }

  // Interactive playground states
  const [btnSize, setBtnSize] = useState<ButtonSize>('md')
  const [btnLoading, setBtnLoading] = useState(false)
  const [btnDisabled, setBtnDisabled] = useState(false)

  const [sampleName, setSampleName] = useState('Aretes Argolla Oro Rosa Xuping')
  const [sampleSku, setSampleSku] = useState('XP-1042')
  const [sampleCategory, setSampleCategory] = useState('Aretes')
  const [sampleError, setSampleError] = useState(false)
  const [sampleSearch, setSampleSearch] = useState('')
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>('Todas')

  const [tableCompact, setTableCompact] = useState(false)
  const [tablePage, setTablePage] = useState(1)
  const [tablePageSize, setTablePageSize] = useState(4)

  const [gridCols, setGridCols] = useState<2 | 3 | 4>(3)
  const [gridGap, setGridGap] = useState<'sm' | 'md'>('md')

  const [demoPage, setDemoPage] = useState(3)
  const [demoPageSize, setDemoPageSize] = useState(12)

  const [panelModalOpen, setPanelModalOpen] = useState(false)
  const [receiptModalOpen, setReceiptModalOpen] = useState(false)
  const [selectedPay, setSelectedPay] = useState<SinglePaymentMethod>('YAPE')

  const filteredSampleProducts = useMemo(() => {
    return SAMPLE_PRODUCTS.filter((item) => {
      const matchesCat = activeCategoryFilter === 'Todas' || item.category === activeCategoryFilter
      const q = sampleSearch.trim().toLowerCase()
      const matchesQ = !q || item.name.toLowerCase().includes(q) || item.sku.toLowerCase().includes(q)
      return matchesCat && matchesQ
    })
  }, [activeCategoryFilter, sampleSearch])

  const activeFiltersCount = (activeCategoryFilter !== 'Todas' ? 1 : 0) + (sampleSearch.trim() ? 1 : 0)

  const tableColumns: DataTableColumn<SampleProduct>[] = [
    {
      key: 'sku',
      header: 'SKU',
      sortable: true,
      sortValue: (r) => r.sku,
      render: (r) => (
        <span
          className="font-mono-num text-[11px] font-semibold px-1.5 py-0.5 border"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-subtle)',
            borderRadius: 'var(--radius-tag)',
            color: 'var(--text-secondary)',
          }}
        >
          {r.sku}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Producto',
      sortable: true,
      sortValue: (r) => r.name,
      render: (r) => <span className="font-semibold">{r.name}</span>,
    },
    {
      key: 'category',
      header: 'Categoría',
      sortable: true,
      sortValue: (r) => r.category,
      render: (r) => <span style={{ color: 'var(--text-secondary)' }}>{r.category}</span>,
    },
    {
      key: 'stock',
      header: 'Stock',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.stock,
      render: (r) => (
        <span
          className={cn(
            'font-mono-num text-xs font-bold px-2 py-0.5 border inline-block',
            r.stock <= 5 ? 'text-amber-800 bg-amber-50 border-amber-200' : ''
          )}
          style={
            r.stock > 5
              ? {
                  backgroundColor: 'var(--brand-accent-soft)',
                  borderColor: 'color-mix(in srgb, var(--brand-accent) 22%, transparent)',
                  borderRadius: 'var(--radius-tag)',
                  color: 'var(--brand-accent-text)',
                }
              : { borderRadius: 'var(--radius-tag)' }
          }
        >
          {r.stock} und
        </span>
      ),
    },
    {
      key: 'price',
      header: 'Precio',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.price,
      render: (r) => (
        <span className="font-mono-num font-bold" style={{ color: 'var(--brand-accent)' }}>
          {formatCurrency(r.price)}
        </span>
      ),
    },
  ]

  const buttonVariants: { variant: ButtonVariant; label: string }[] = [
    { variant: 'accent', label: 'Cobrar / Principal' },
    { variant: 'primary', label: 'Acción Oscura' },
    { variant: 'secondary', label: 'Secundario' },
    { variant: 'ghost', label: 'Sutil / Ghost' },
    { variant: 'danger', label: 'Eliminar' },
    { variant: 'danger-outline', label: 'Anular' },
  ]

  const paymentMethods: { id: SinglePaymentMethod; label: string }[] = [
    { id: 'YAPE', label: 'Yape' },
    { id: 'PLIN', label: 'Plin' },
    { id: 'CASH', label: 'Efectivo' },
    { id: 'CARD', label: 'Tarjeta' },
    { id: 'TRANSFER', label: 'Transferencia' },
  ]

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Estudio de Componentes</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            Personaliza el acabado visual de cada componente en tiempo real. Cada opción que elijas se aplica al instante en toda la aplicación.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<ArrowCounterClockwise className="w-4 h-4" />}
            onClick={resetDefaults}
          >
            Restablecer
          </Button>
        </div>
      </div>

      {/* Quick Presets */}
      <section className="panel p-4 space-y-3" aria-label="Estilos predefinidos">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkle className="w-4 h-4" style={{ color: 'var(--brand-accent)' }} />
            <h2 className="text-sm font-bold">Presets completos de diseño</h2>
          </div>
          <span className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
            Paleta activa: {settings.palette === 'soft-rose' ? 'Zafiro & Pizarra' : 'Esmeralda Boutique'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {PRESETS.map((preset) => {
            const isActive =
              preset.config.buttonFinish === styles.buttonFinish &&
              preset.config.surfaceDepth === styles.surfaceDepth &&
              preset.config.radiusScale === styles.radiusScale &&
              preset.config.inputStyle === styles.inputStyle &&
              preset.config.tableStyle === styles.tableStyle &&
              preset.config.modalStyle === styles.modalStyle &&
              preset.config.paginationStyle === styles.paginationStyle

            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className={cn(
                  'panel-interactive p-3.5 text-left cursor-pointer flex items-start justify-between gap-3',
                  isActive && 'ring-2 ring-[var(--brand-accent)]'
                )}
                style={
                  isActive
                    ? {
                        borderColor: 'var(--brand-accent)',
                        backgroundColor: 'var(--brand-accent-soft)',
                      }
                    : undefined
                }
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-bold">{preset.label}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {preset.summary}
                  </p>
                </div>
                {isActive && (
                  <span
                    className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-white"
                    style={{ backgroundColor: 'var(--brand-accent)' }}
                  >
                    <Check className="w-3.5 h-3.5" weight="bold" />
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </section>

      {/* 1. Superficies y Contornos */}
      <section className="panel overflow-hidden">
        <div className="module-head px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Layout className="w-4 h-4" style={{ color: 'var(--brand-accent)' }} />
            <div>
              <h2 className="text-sm font-bold">Superficies, Paneles y Geometría</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Controla la profundidad de tarjetas, módulos y el radio de bordes en todo el sistema.
              </p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-5">
          <div className="flex flex-wrap gap-6">
            <OptionSegmented
              label="Profundidad de superficie"
              value={styles.surfaceDepth}
              onChange={(v) => updateStyle('surfaceDepth', v)}
              options={[
                { value: 'elevated-showcase', label: 'Vitrina Elevada' },
                { value: 'crisp-hairline', label: 'Filete Nítido' },
                { value: 'editorial-flat', label: 'Editorial Plano' },
              ]}
            />
            <OptionSegmented
              label="Radio de contornos"
              value={styles.radiusScale}
              onChange={(v) => updateStyle('radiusScale', v)}
              options={[
                { value: 'sharp', label: 'Afilado (3px)' },
                { value: 'balanced', label: 'Equilibrado (6px)' },
                { value: 'soft', label: 'Suave (10px)' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="metric-strip p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Ventas del turno
                </p>
                <p className="text-xl font-bold font-mono-num mt-0.5">{formatCurrency(1485.5)}</p>
              </div>
              <span
                className="w-9 h-9 border flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--brand-accent-soft)',
                  borderColor: 'color-mix(in srgb, var(--brand-accent) 22%, transparent)',
                  borderRadius: 'var(--radius-control)',
                  color: 'var(--brand-accent-text)',
                }}
              >
                <Storefront className="w-4 h-4" />
              </span>
            </div>

            <div className="panel-interactive p-4 flex items-center justify-between cursor-pointer">
              <div>
                <span
                  className="font-mono-num text-[10px] font-semibold px-1.5 py-0.5 border"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 'var(--radius-tag)',
                    color: 'var(--text-muted)',
                  }}
                >
                  XP-1042
                </span>
                <p className="text-sm font-bold mt-1.5">Aretes Argolla Oro Rosa</p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  18 unidades en vitrina
                </p>
              </div>
              <p className="font-mono-num text-base font-bold" style={{ color: 'var(--brand-accent)' }}>
                {formatCurrency(38)}
              </p>
            </div>

            <div className="panel overflow-hidden">
              <div className="module-head px-3.5 py-2 flex items-center justify-between text-xs font-semibold">
                <span>Módulo con cabecera</span>
                <span className="font-mono-num" style={{ color: 'var(--brand-accent)' }}>
                  Activo
                </span>
              </div>
              <div className="p-3.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                Módulo estándar con franja superior <code>.module-head</code> y filete arquitectónico.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Botones */}
      <section className="panel overflow-hidden">
        <div className="module-head px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <DiamondsFour className="w-4 h-4" style={{ color: 'var(--brand-accent)' }} />
            <div>
              <h2 className="text-sm font-bold">Botones y Acciones Táctiles</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Elige el acabado de superficie, tamaño y prueba los estados de carga o bloqueo.
              </p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-5">
          <div className="flex flex-wrap items-end gap-6">
            <OptionSegmented
              label="Acabado del botón"
              value={styles.buttonFinish}
              onChange={(v) => updateStyle('buttonFinish', v)}
              options={[
                { value: 'beveled-jewel', label: 'Bisel Joya' },
                { value: 'architectural', label: 'Arquitectónico' },
                { value: 'minimal-flat', label: 'Plano Minimal' },
              ]}
            />
            <OptionSegmented<ButtonSize>
              label="Tamaño de prueba"
              value={btnSize}
              onChange={setBtnSize}
              options={[
                { value: 'sm', label: 'Compacto (sm)' },
                { value: 'md', label: 'Estándar (md)' },
                { value: 'lg', label: 'Mostrador (lg)' },
              ]}
            />
            <div className="flex items-center gap-2 pb-0.5">
              <Button
                variant={btnLoading ? 'accent' : 'secondary'}
                size="sm"
                onClick={() => setBtnLoading((p) => !p)}
              >
                {btnLoading ? 'Cargando: Sí' : 'Probar carga'}
              </Button>
              <Button
                variant={btnDisabled ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setBtnDisabled((p) => !p)}
              >
                {btnDisabled ? 'Deshabilitado: Sí' : 'Probar deshabilitado'}
              </Button>
            </div>
          </div>

          <div
            className="p-4 border flex flex-wrap items-center gap-3"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-panel)',
            }}
          >
            {buttonVariants.map((b) => (
              <Button
                key={b.variant}
                variant={b.variant}
                size={btnSize}
                loading={btnLoading}
                disabled={btnDisabled}
                leftIcon={
                  b.variant === 'accent' ? (
                    <Plus className="w-4 h-4" />
                  ) : b.variant === 'danger' ? (
                    <Trash className="w-4 h-4" />
                  ) : undefined
                }
              >
                {b.label}
              </Button>
            ))}
            <Button
              variant="secondary"
              size="icon"
              loading={btnLoading}
              disabled={btnDisabled}
              aria-label="Vista rápida"
              title="Botón de icono"
            >
              <Eye className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </section>

      {/* 3. Campos de Formulario */}
      <section className="panel overflow-hidden">
        <div className="module-head px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MagnifyingGlass className="w-4 h-4" style={{ color: 'var(--brand-accent)' }} />
            <div>
              <h2 className="text-sm font-bold">Campos de Formulario e Inputs</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Estilos de entrada de texto, selectores, contraseñas y validación inline.
              </p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <OptionSegmented
              label="Estilo de campo"
              value={styles.inputStyle}
              onChange={(v) => updateStyle('inputStyle', v)}
              options={[
                { value: 'framed', label: 'Enmarcado' },
                { value: 'tinted', label: 'Tintado Suave' },
                { value: 'underlined', label: 'Subrayado Editorial' },
              ]}
            />
            <Button
              variant={sampleError ? 'danger-outline' : 'secondary'}
              size="sm"
              onClick={() => setSampleError((p) => !p)}
            >
              {sampleError ? 'Ocultar error de validación' : 'Simular error de validación'}
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <FormField
              label="Nombre del producto"
              required
              error={sampleError ? 'Ingresa al menos 3 caracteres.' : undefined}
              hint="Visible en boleta y mostrador"
            >
              {(a11y) => (
                <TextInput
                  {...a11y}
                  value={sampleName}
                  onChange={(e) => setSampleName(e.target.value)}
                  placeholder="Ej. Aretes Xuping"
                />
              )}
            </FormField>

            <FormField label="Precio de venta" required rightLabel="Moneda: PEN">
              {(a11y) => (
                <TextInput
                  {...a11y}
                  leftAddon="S/"
                  defaultValue="45.00"
                  className="font-mono-num font-semibold"
                />
              )}
            </FormField>

            <FormField label="Categoría" optional>
              {(a11y) => (
                <SelectInput
                  {...a11y}
                  value={sampleCategory}
                  onChange={(e) => setSampleCategory(e.target.value)}
                >
                  <option value="Aretes">Aretes</option>
                  <option value="Collares">Collares</option>
                  <option value="Pulseras">Pulseras</option>
                  <option value="Hogar">Hogar y Vajilla</option>
                </SelectInput>
              )}
            </FormField>

            <FormField label="Clave de supervisor" hint="Pulsa el ojo para revelar">
              {(a11y) => (
                <TextInput
                  {...a11y}
                  type="password"
                  defaultValue="miryan2026"
                />
              )}
            </FormField>
          </div>
        </div>
      </section>

      {/* 4. Barra de Filtros */}
      <section className="panel overflow-hidden">
        <div className="module-head px-5 py-3.5 flex items-center gap-2.5">
          <Funnel className="w-4 h-4" style={{ color: 'var(--brand-accent)' }} />
          <div>
            <h2 className="text-sm font-bold">Barra de Filtros (FilterToolbar)</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Combina categorías, búsqueda instantánea y contador de filtros activos.
            </p>
          </div>
        </div>

        <div className="p-5">
          <FilterToolbar
            searchValue={sampleSearch}
            onSearchChange={setSampleSearch}
            searchPlaceholder="Buscar por SKU o producto..."
            activeFiltersCount={activeFiltersCount}
            onResetFilters={() => {
              setActiveCategoryFilter('Todas')
              setSampleSearch('')
            }}
            resultsSummary={`Mostrando ${filteredSampleProducts.length} de ${SAMPLE_PRODUCTS.length} artículos`}
          >
            {['Todas', 'Aretes', 'Collares', 'Pulseras', 'Hogar'].map((cat) => {
              const active = activeCategoryFilter === cat
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategoryFilter(cat)}
                  className="px-3 py-1.5 text-xs font-semibold border transition-all cursor-pointer"
                  style={{
                    borderRadius: 'var(--radius-control)',
                    backgroundColor: active ? 'var(--brand-accent)' : 'var(--bg-surface)',
                    borderColor: active ? 'var(--brand-accent)' : 'var(--border-subtle)',
                    color: active ? '#ffffff' : 'var(--text-secondary)',
                  }}
                >
                  {cat}
                </button>
              )
            })}
          </FilterToolbar>
        </div>
      </section>

      {/* 5. Tabla de Datos */}
      <section className="panel overflow-hidden">
        <div className="module-head px-5 py-3.5 flex items-center gap-2.5">
          <Package className="w-4 h-4" style={{ color: 'var(--brand-accent)' }} />
          <div>
            <h2 className="text-sm font-bold">Tabla de Datos (DataTable)</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Elige el estilo de filas, densidad y prueba el ordenamiento por columnas.
            </p>
          </div>
        </div>

        <div className="p-5 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <OptionSegmented
              label="Estilo de filas"
              value={styles.tableStyle}
              onChange={(v) => updateStyle('tableStyle', v)}
              options={[
                { value: 'lined', label: 'Líneas Nítidas' },
                { value: 'zebra', label: 'Cebra Alternada' },
                { value: 'spacious', label: 'Espaciada' },
              ]}
            />
            <Button
              variant={tableCompact ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setTableCompact((p) => !p)}
            >
              {tableCompact ? 'Densidad: Compacta' : 'Densidad: Estándar'}
            </Button>
          </div>

          <DataTable
            data={filteredSampleProducts}
            columns={tableColumns}
            keyExtractor={(r) => r.id}
            compact={tableCompact}
            onRowClick={(r) => showToast(`Seleccionaste ${r.name} (${r.sku})`)}
            pagination={{
              page: tablePage,
              pageSize: tablePageSize,
              onPageChange: setTablePage,
              onPageSizeChange: (next) => {
                setTablePageSize(next)
                setTablePage(1)
              },
              pageSizeOptions: [3, 4, 6],
              itemLabel: 'productos',
            }}
          />
        </div>
      </section>

      {/* 6. Grilla de Catálogo */}
      <section className="panel overflow-hidden">
        <div className="module-head px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold">Grilla de Catálogo (DataGrid)</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Prueba el número de columnas y separación entre tarjetas del mostrador.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {([2, 3, 4] as const).map((cols) => (
              <Button
                key={cols}
                variant={gridCols === cols ? 'accent' : 'secondary'}
                size="sm"
                onClick={() => setGridCols(cols)}
              >
                {cols} cols
              </Button>
            ))}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setGridGap((g) => (g === 'sm' ? 'md' : 'sm'))}
            >
              Espacio: {gridGap === 'sm' ? 'Cerrado' : 'Amplio'}
            </Button>
          </div>
        </div>

        <div className="p-5">
          <DataGrid
            data={filteredSampleProducts.slice(0, 4)}
            keyExtractor={(item) => item.id}
            columns={gridCols}
            gap={gridGap}
            renderItem={(item) => (
              <div className="panel-interactive overflow-hidden flex flex-col justify-between h-full">
                <div className="module-head px-3 py-2 flex items-center justify-between">
                  <span className="font-mono-num text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                    {item.sku}
                  </span>
                  <span className="font-mono-num text-[11px] font-bold" style={{ color: 'var(--brand-accent-text)' }}>
                    {item.stock} und
                  </span>
                </div>
                <div className="p-3.5 space-y-2">
                  <p className="text-xs font-bold leading-snug">{item.name}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {item.category}
                    </span>
                    <span className="font-mono-num text-sm font-bold" style={{ color: 'var(--brand-accent)' }}>
                      {formatCurrency(item.price)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          />
        </div>
      </section>

      {/* 7. Paginación */}
      <section className="panel overflow-hidden">
        <div className="module-head px-5 py-3.5">
          <h2 className="text-sm font-bold">Paginación (Pagination)</h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Elige cómo se muestran los controles de página en tablas y listados.
          </p>
        </div>

        <div className="p-5 space-y-4">
          <OptionSegmented
            label="Formato de paginación"
            value={styles.paginationStyle}
            onChange={(v) => updateStyle('paginationStyle', v)}
            options={[
              { value: 'numbers', label: 'Botones Individuales' },
              { value: 'pill-bar', label: 'Barra Segmentada' },
              { value: 'compact-arrows', label: 'Compacta (Anterior / Siguiente)' },
            ]}
          />

          <div
            className="border"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-panel)',
            }}
          >
            <Pagination
              page={demoPage}
              pageSize={demoPageSize}
              totalItems={128}
              onPageChange={setDemoPage}
              onPageSizeChange={(n) => {
                setDemoPageSize(n)
                setDemoPage(1)
              }}
              itemLabel="ventas"
            />
          </div>
        </div>
      </section>

      {/* 8. Modales y Ticket + Medios de Pago */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="panel overflow-hidden">
          <div className="module-head px-5 py-3.5 flex items-center gap-2.5">
            <Receipt className="w-4 h-4" style={{ color: 'var(--brand-accent)' }} />
            <div>
              <h2 className="text-sm font-bold">Modales y Ticket Térmico</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Selecciona el fondo y abre una vista previa real.
              </p>
            </div>
          </div>

          <div className="p-5 space-y-5">
            <OptionSegmented
              label="Fondo y superficie del modal"
              value={styles.modalStyle}
              onChange={(v) => updateStyle('modalStyle', v)}
              options={[
                { value: 'backdrop-blur', label: 'Desenfoque Suave' },
                { value: 'dimmed', label: 'Oscurecido Nítido' },
                { value: 'glass-sheet', label: 'Cristal Translúcido' },
              ]}
            />

            <div className="flex flex-wrap gap-3">
              <Button variant="primary" onClick={() => setPanelModalOpen(true)}>
                Abrir modal estándar
              </Button>
              <Button variant="accent" leftIcon={<Receipt className="w-4 h-4" />} onClick={() => setReceiptModalOpen(true)}>
                Abrir ticket térmico
              </Button>
            </div>
          </div>
        </section>

        <section className="panel overflow-hidden">
          <div className="module-head px-5 py-3.5 flex items-center gap-2.5">
            <CreditCard className="w-4 h-4" style={{ color: 'var(--brand-accent)' }} />
            <div>
              <h2 className="text-sm font-bold">Canales de Pago (PaymentBrandIcon)</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Iconos oficiales de Yape, Plin, Efectivo, Tarjeta y Transferencia con marco de marca.
              </p>
            </div>
          </div>

          <div className="p-5 flex flex-wrap gap-3">
            {paymentMethods.map((pm) => {
              const active = selectedPay === pm.id
              return (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setSelectedPay(pm.id)}
                  className={cn(
                    'panel-interactive px-3.5 py-2.5 flex items-center gap-2.5 cursor-pointer',
                    active && 'ring-2 ring-[var(--brand-accent)]'
                  )}
                  style={
                    active
                      ? {
                          borderColor: 'var(--brand-accent)',
                          backgroundColor: 'var(--brand-accent-soft)',
                        }
                      : undefined
                  }
                >
                  <PaymentBrandIcon method={pm.id} size="md" framed />
                  <span className="text-xs font-bold">{pm.label}</span>
                </button>
              )
            })}
          </div>
        </section>
      </div>

      {/* Live Panel Modal Preview */}
      <Modal open={panelModalOpen} onClose={() => setPanelModalOpen(false)} ariaLabel="Vista previa de modal">
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold">Vista previa de Modal</h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Estilo activo: <strong>{styles.modalStyle}</strong> · Radio: <strong>{styles.radiusScale}</strong>
              </p>
            </div>
          </div>

          <FormField label="Observación de prueba" hint="Cierra con Esc o haciendo clic fuera">
            {(a11y) => <TextInput {...a11y} defaultValue="Entrega en bolsa de regalo boutique" />}
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setPanelModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="accent"
              onClick={() => {
                setPanelModalOpen(false)
                showToast('Modal confirmado')
              }}
            >
              Confirmar
            </Button>
          </div>
        </div>
      </Modal>

      {/* Live Thermal Receipt Modal Preview */}
      <Modal
        open={receiptModalOpen}
        onClose={() => setReceiptModalOpen(false)}
        variant="receipt"
        maxWidthClass="max-w-sm"
        ariaLabel="Vista previa de ticket térmico"
      >
        <div className="text-center space-y-1 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <p className="font-heading font-bold text-base">{settings.storeName}</p>
          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            RUC {settings.ruc} · {settings.address}
          </p>
          <p className="font-mono-num text-xs font-bold pt-1">NOTA DE VENTA B001-0042</p>
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex justify-between">
            <span>2x Aretes Argolla Oro Rosa</span>
            <span className="font-mono-num font-semibold">{formatCurrency(76)}</span>
          </div>
          <div className="flex justify-between">
            <span>1x Collar Corazón Circonia</span>
            <span className="font-mono-num font-semibold">{formatCurrency(54)}</span>
          </div>
        </div>

        <div
          className="border-t pt-3 flex items-center justify-between font-bold"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span className="text-xs uppercase tracking-wider">Total pagado</span>
          <span className="font-mono-num text-lg" style={{ color: 'var(--brand-accent)' }}>
            {formatCurrency(130)}
          </span>
        </div>

        <div className="pt-2 flex justify-end">
          <Button variant="secondary" size="sm" fullWidth onClick={() => setReceiptModalOpen(false)}>
            Cerrar vista previa
          </Button>
        </div>
      </Modal>
    </div>
  )
}
