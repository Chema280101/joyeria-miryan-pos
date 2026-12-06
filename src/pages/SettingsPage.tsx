import { useMemo, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react'
import { Check, Copy, DownloadSimple, Globe, Plus, UploadSimple, X } from '@phosphor-icons/react'
import { useBoutiqueStore, type BoutiquePalette } from '@/store/useBoutiqueStore'
import { Button } from '@/components/ui/Button'
import { FormField, SelectInput, TextInput } from '@/components/ui/FormField'
import { cn } from '@/lib/utils'
import { compressProductImage } from '@/lib/imageOptimizer'

interface SettingsErrors {
  storeName?: string
  ruc?: string
  dailyGoal?: string
  invoicingApiUrl?: string
  boletaSerie?: string
  facturaSerie?: string
  categories?: string
  publicSlug?: string
}

export function SettingsPage() {
  const { settings, updateSettings, showToast } = useBoutiqueStore()
  const [form, setForm] = useState(settings)
  const [categories, setCategories] = useState<string[]>(settings.categories)
  const [newCategory, setNewCategory] = useState('')
  const [dailyGoalInput, setDailyGoalInput] = useState(String(settings.dailyGoal ?? 600))
  const [errors, setErrors] = useState<SettingsErrors>({})
  const [testingCatalogApi, setTestingCatalogApi] = useState(false)
  const [catalogTestResult, setCatalogTestResult] = useState<{
    ok: boolean
    message: string
  } | null>(null)

  const currencySymbol = form.currency === 'USD' ? '$' : 'S/'

  const isDirty = useMemo(() => {
    const formChanged =
      form.storeName !== settings.storeName ||
      form.subtitle !== settings.subtitle ||
      form.razonSocial !== settings.razonSocial ||
      form.ruc !== settings.ruc ||
      form.phone !== settings.phone ||
      form.currency !== settings.currency ||
      form.address !== settings.address ||
      form.invoicingApiUrl !== settings.invoicingApiUrl ||
      form.invoicingApiKey !== settings.invoicingApiKey ||
      form.boletaSerie !== settings.boletaSerie ||
      form.facturaSerie !== settings.facturaSerie ||
      form.nextBoletaNumber !== settings.nextBoletaNumber ||
      form.nextFacturaNumber !== settings.nextFacturaNumber ||
      Boolean(form.publicCatalogEnabled) !== Boolean(settings.publicCatalogEnabled) ||
      (form.publicSlug ?? 'joyeria-miryan') !== (settings.publicSlug ?? 'joyeria-miryan') ||
      (form.publicWhatsapp ?? '') !== (settings.publicWhatsapp ?? '') ||
      Boolean(form.catalogShowStock ?? true) !== Boolean(settings.catalogShowStock ?? true) ||
      Boolean(form.catalogShowWholesale ?? false) !== Boolean(settings.catalogShowWholesale ?? false)
    const goalChanged = Number(dailyGoalInput) !== (settings.dailyGoal ?? 600)
    const catsChanged =
      categories.length !== settings.categories.length ||
      categories.some((c, i) => c !== settings.categories[i])
    return formChanged || goalChanged || catsChanged
  }, [form, dailyGoalInput, categories, settings])

  const initials = (form.storeName || 'AB')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')

  const sunatConfigured = Boolean(form.invoicingApiUrl.trim() && form.invoicingApiKey.trim())

  const handleAddCategory = () => {
    const trimmed = newCategory.trim()
    if (!trimmed) return
    if (categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      showToast('Esa categoría ya existe', 'info')
      return
    }
    setCategories((prev) => [...prev, trimmed])
    setNewCategory('')
    if (errors.categories) setErrors((prev) => ({ ...prev, categories: undefined }))
  }

  const handleCategoryKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleAddCategory()
    }
  }

  const handleRemoveCategory = (idx: number) => {
    if (categories.length <= 1) {
      showToast('Debe quedar al menos una categoría activa', 'error')
      return
    }
    setCategories((prev) => prev.filter((_, i) => i !== idx))
  }

  const validate = (): SettingsErrors => {
    const next: SettingsErrors = {}
    if (!form.storeName.trim()) {
      next.storeName = 'El nombre comercial es obligatorio.'
    }
    const rucTrim = form.ruc.trim()
    if (rucTrim && !/^\d{11}$/.test(rucTrim)) {
      next.ruc = 'El RUC debe tener exactamente 11 dígitos numéricos.'
    }
    const goalNum = Number(dailyGoalInput)
    if (dailyGoalInput.trim() === '' || Number.isNaN(goalNum) || goalNum <= 0) {
      next.dailyGoal = 'Ingresa una meta diaria mayor a 0.'
    }
    const apiTrim = form.invoicingApiUrl.trim()
    if (apiTrim && !/^https?:\/\/.+/.test(apiTrim)) {
      next.invoicingApiUrl = 'Debe ser una URL válida que comience con https:// o http://.'
    }
    if (!/^[A-Z0-9]{4}$/.test(form.boletaSerie.trim().toUpperCase())) {
      next.boletaSerie = 'Serie de 4 caracteres (ej. B001).'
    }
    if (!/^[A-Z0-9]{4}$/.test(form.facturaSerie.trim().toUpperCase())) {
      next.facturaSerie = 'Serie de 4 caracteres (ej. F001).'
    }
    if (categories.length === 0) {
      next.categories = 'Agrega al menos una categoría.'
    }
    const slugTrim = (form.publicSlug ?? '').trim().toLowerCase()
    if (form.publicCatalogEnabled && (!slugTrim || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slugTrim))) {
      next.publicSlug = 'Usa solo minúsculas, números y guiones (ej. joyeria-miryan).'
    }
    return next
  }

  const handleSave = (e: FormEvent) => {
    e.preventDefault()
    const nextErrors = validate()
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      showToast('Revisa los campos marcados antes de guardar', 'error')
      return
    }
    updateSettings({
      ...form,
      storeName: form.storeName.trim(),
      ruc: form.ruc.trim(),
      invoicingApiUrl: form.invoicingApiUrl.trim(),
      boletaSerie: form.boletaSerie.trim().toUpperCase(),
      facturaSerie: form.facturaSerie.trim().toUpperCase(),
      nextBoletaNumber: Math.max(1, Math.floor(Number(form.nextBoletaNumber) || 1)),
      nextFacturaNumber: Math.max(1, Math.floor(Number(form.nextFacturaNumber) || 1)),
      dailyGoal: Math.round(Number(dailyGoalInput)),
      categories,
      publicCatalogEnabled: Boolean(form.publicCatalogEnabled),
      publicSlug: (form.publicSlug ?? 'joyeria-miryan')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'joyeria-miryan',
      publicWhatsapp: (form.publicWhatsapp ?? '').trim(),
      catalogShowStock: Boolean(form.catalogShowStock ?? true),
      catalogShowWholesale: Boolean(form.catalogShowWholesale ?? false),
    })
    showToast('Parámetros guardados')
  }

  const handleReset = () => {
    setForm(settings)
    setCategories(settings.categories)
    setDailyGoalInput(String(settings.dailyGoal ?? 600))
    setNewCategory('')
    setErrors({})
    setCatalogTestResult(null)
  }

  const normalizedSlug =
    (form.publicSlug ?? 'joyeria-miryan')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'joyeria-miryan'

  const catalogEndpointUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/catalog?slug=${encodeURIComponent(normalizedSlug)}`
      : `/api/catalog?slug=${encodeURIComponent(normalizedSlug)}`

  const handleCopyCatalogUrl = async () => {
    try {
      await navigator.clipboard.writeText(catalogEndpointUrl)
      showToast('URL del catálogo copiada')
    } catch {
      showToast('No se pudo copiar al portapapeles', 'error')
    }
  }

  const handleTestCatalogConnection = async () => {
    setTestingCatalogApi(true)
    setCatalogTestResult(null)
    try {
      const res = await fetch(`/api/catalog?slug=${encodeURIComponent(normalizedSlug)}`)
      const contentType = res.headers.get('content-type') || ''
      if (!contentType.includes('application/json')) {
        setCatalogTestResult({
          ok: false,
          message:
            'El endpoint /api/catalog solo responde en Vercel (o vercel dev). En Vite local no se ejecutan funciones serverless.',
        })
        return
      }
      const data = (await res.json()) as { enabled?: boolean; products?: unknown[]; error?: string }
      if (res.ok && data.enabled) {
        const count = Array.isArray(data.products) ? data.products.length : 0
        setCatalogTestResult({
          ok: true,
          message: `Conexión activa: ${count} producto(s) públicos listos para tu web.`,
        })
      } else {
        setCatalogTestResult({
          ok: false,
          message: data.error || 'Guarda los cambios con el catálogo activado y ejecuta la migración SQL en Supabase.',
        })
      }
    } catch {
      setCatalogTestResult({
        ok: false,
        message: 'No se pudo contactar con /api/catalog.',
      })
    } finally {
      setTestingCatalogApi(false)
    }
  }

  const handlePaletteSelect = (palette: BoutiquePalette) => {
    setForm((prev) => ({ ...prev, palette }))
    updateSettings({ palette })
  }

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const result = await compressProductImage(file, {
        maxDimension: 256,
        quality: 0.85,
        cropSquare: true,
      })
      setForm((prev) => ({ ...prev, logoUrl: result.dataUrl }))
      updateSettings({ logoUrl: result.dataUrl })
      showToast('Logotipo actualizado')
    } catch {
      showToast('No se pudo procesar el logotipo', 'error')
    }
  }

  const handleExportBackup = () => {
    const state = useBoutiqueStore.getState()
    const payload = {
      exportedAt: new Date().toISOString(),
      settings: state.settings,
      products: state.products,
      customers: state.customers,
      sales: state.sales,
      cashSessions: state.cashSessions,
      expenses: state.expenses,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `respaldo-tienda-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    showToast('Copia de seguridad descargada')
  }

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight">Configuración</h1>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
          Datos de tienda, apariencia, líneas de inventario y SUNAT
        </p>
      </div>

      <form onSubmit={handleSave} noValidate className="space-y-6">
        {/* Section 1: Identidad comercial + Live Ticket Header Preview */}
        <section
          className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-5 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="md:col-span-4 space-y-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold">Datos del comercio</h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Información impresa en la cabecera de las notas de venta y comprobantes electrónicos.
              </p>
            </div>

            {/* Live Ticket Header Preview */}
            <div className="pt-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Vista previa de cabecera
              </p>
              <div className="receipt-sheet p-4 text-center space-y-1">
                <div className="flex justify-center pb-1">
                  <div
                    className="w-9 h-9 rounded-lg border overflow-hidden flex items-center justify-center font-mono-num text-xs font-bold"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: form.logoUrl ? 'var(--bg-surface)' : 'var(--brand-primary)',
                      color: 'var(--brand-on-primary)',
                    }}
                  >
                    {form.logoUrl ? (
                      <img src={form.logoUrl} alt="Logo" className="w-full h-full object-cover" />
                    ) : (
                      initials || 'AB'
                    )}
                  </div>
                </div>
                <p className="font-heading text-sm font-bold uppercase truncate">
                  {form.storeName || 'Nombre de tienda'}
                </p>
                {form.razonSocial && (
                  <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                    {form.razonSocial}
                  </p>
                )}
                <p className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {form.ruc ? `RUC ${form.ruc}` : 'RUC —'}
                </p>
                <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                  {form.address || 'Dirección de tienda'}
                  {form.phone ? ` · ${form.phone}` : ''}
                </p>
              </div>
              <div className="receipt-tear" aria-hidden="true" />
            </div>
          </div>

          <div className="md:col-span-8 panel p-5 space-y-4">
            <div className="flex items-center gap-4 pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <div
                className="w-12 h-12 rounded-md border overflow-hidden shrink-0 flex items-center justify-center font-mono-num text-sm font-semibold"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: form.logoUrl ? 'var(--bg-surface)' : 'var(--brand-primary)',
                  color: 'var(--brand-on-primary)',
                }}
              >
                {form.logoUrl ? (
                  <img src={form.logoUrl} alt="Logo" className="w-full h-full object-cover" />
                ) : (
                  initials || 'AB'
                )}
              </div>
              <div className="space-y-1">
                <label
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs font-medium cursor-pointer hover:bg-black/[0.03]"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <UploadSimple className="w-3.5 h-3.5" />
                  <span>Cambiar logotipo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>
                {form.logoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setForm((prev) => ({ ...prev, logoUrl: '' }))
                      updateSettings({ logoUrl: '' })
                    }}
                    className="block text-[11px] text-red-700 hover:underline cursor-pointer"
                  >
                    Restaurar monograma
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField id="set-name" label="Nombre comercial" required error={errors.storeName}>
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    value={form.storeName}
                    onChange={(e) => {
                      setForm({ ...form, storeName: e.target.value })
                      if (errors.storeName) setErrors((prev) => ({ ...prev, storeName: undefined }))
                    }}
                    placeholder="Joyería Miryan"
                  />
                )}
              </FormField>

              <FormField id="set-sub" label="Rubro o giro">
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    value={form.subtitle}
                    onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                    placeholder="Bisutería, cristalería y regalos"
                  />
                )}
              </FormField>

              <FormField id="set-razon" label="Razón social">
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    value={form.razonSocial}
                    onChange={(e) => setForm({ ...form, razonSocial: e.target.value })}
                    placeholder="Mi Empresa S.A.C."
                  />
                )}
              </FormField>

              <FormField
                id="set-ruc"
                label="Número de RUC"
                hint="11 dígitos numéricos para emisión SUNAT"
                error={errors.ruc}
              >
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    inputMode="numeric"
                    maxLength={11}
                    value={form.ruc}
                    onChange={(e) => {
                      setForm({ ...form, ruc: e.target.value.replace(/\D/g, '') })
                      if (errors.ruc) setErrors((prev) => ({ ...prev, ruc: undefined }))
                    }}
                    placeholder="20600000001"
                    className="font-mono-num"
                  />
                )}
              </FormField>

              <FormField id="set-phone" label="Teléfono / WhatsApp">
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    type="tel"
                    inputMode="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="999 888 777"
                    className="font-mono-num"
                  />
                )}
              </FormField>

              <FormField id="set-currency" label="Moneda principal">
                {(a11y) => (
                  <SelectInput
                    {...a11y}
                    value={form.currency}
                    onChange={(e) =>
                      setForm({ ...form, currency: e.target.value as 'PEN' | 'USD' })
                    }
                  >
                    <option value="PEN">Soles (S/ · PEN)</option>
                    <option value="USD">Dólares ($ · USD)</option>
                  </SelectInput>
                )}
              </FormField>

              <FormField id="set-addr" label="Dirección fiscal / tienda">
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Av. Larco 123, Miraflores"
                  />
                )}
              </FormField>

              <FormField
                id="set-goal"
                label="Meta diaria de ventas"
                hint="Usada en la barra de progreso de Resumen del día"
                error={errors.dailyGoal}
              >
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    type="number"
                    inputMode="decimal"
                    min="1"
                    step="10"
                    value={dailyGoalInput}
                    onChange={(e) => {
                      setDailyGoalInput(e.target.value)
                      if (errors.dailyGoal) setErrors((prev) => ({ ...prev, dailyGoal: undefined }))
                    }}
                    leftAddon={currencySymbol}
                    className="font-mono-num font-semibold"
                  />
                )}
              </FormField>
            </div>
          </div>
        </section>

        {/* Section 2: Apariencia de terminal */}
        <section
          className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-5 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="md:col-span-4 space-y-1">
            <h2 className="text-sm font-semibold">Esquema de color</h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Selecciona el contraste de trabajo para el mostrador.
            </p>
          </div>

          <div className="md:col-span-8 panel p-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  id: 'luxury-gold' as const,
                  name: 'Catálogo Tinta & Esmeralda',
                  desc: 'Rail blanco nítido, cabecera esmeralda boutique, filetes 1px y precios destacados.',
                  swatches: ['#FFFFFF', '#111315', '#0F624A'],
                },
                {
                  id: 'soft-rose' as const,
                  name: 'Vitrina Zafiro & Pizarra',
                  desc: 'Lienzo frío limpio, acentos azul zafiro y tipografía pizarra profunda.',
                  swatches: ['#FFFFFF', '#0F172A', '#1D4ED8'],
                },
              ].map((p) => {
                const active = form.palette === p.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handlePaletteSelect(p.id)}
                    className="p-3.5 rounded-md border text-left cursor-pointer transition-colors"
                    style={{
                      borderColor: active ? 'var(--brand-accent)' : 'var(--border-subtle)',
                      backgroundColor: active ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                    }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1">
                        {p.swatches.map((hex) => (
                          <span
                            key={hex}
                            className="w-4 h-4 rounded-xs border border-black/15"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      {active && (
                        <span
                          className="font-mono-num text-[11px] font-semibold"
                          style={{ color: 'var(--brand-accent)' }}
                        >
                          ACTIVO
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold">{p.name}</p>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {p.desc}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>
        </section>

        {/* Section 3: Categorías interactivas */}
        <section
          className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-5 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="md:col-span-4 space-y-1">
            <h2 className="text-sm font-semibold">Categorías de catálogo</h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Agrega o quita líneas de producto para organizar las pestañas del punto de venta e inventario.
            </p>
          </div>

          <div className="md:col-span-8 panel p-5 space-y-3.5">
            <div className="flex items-end gap-2">
              <FormField
                id="set-new-cat"
                label="Nueva categoría"
                error={errors.categories}
                className="flex-1"
              >
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    onKeyDown={handleCategoryKeyDown}
                    placeholder="Ej. Carteras, Velas aromáticas..."
                  />
                )}
              </FormField>
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={handleAddCategory}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
              >
                Añadir
              </Button>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {categories.map((cat, idx) => (
                <span
                  key={`${cat}-${idx}`}
                  className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-full text-xs font-medium border"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span>{cat}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveCategory(idx)}
                    aria-label={`Quitar categoría ${cat}`}
                    className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-black/10 cursor-pointer touch-manipulation transition-colors"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Section 4: Facturación Electrónica */}
        <section
          className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-5 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="md:col-span-4 space-y-2">
            <h2 className="text-sm font-semibold">Facturación SUNAT (PSE)</h2>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border',
                sunatConfigured
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              )}
            >
              <span
                className={cn(
                  'w-1.5 h-1.5 rounded-full',
                  sunatConfigured ? 'bg-emerald-500' : 'bg-amber-500'
                )}
              />
              {sunatConfigured ? 'Credenciales configuradas' : 'Modo simulación local'}
            </span>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Opcional. Si no ingresas credenciales externas, las boletas y facturas se emiten en
              modo simulación local con tus series y correlativos.
            </p>
          </div>

          <div className="md:col-span-8 panel p-5 space-y-4">
            <FormField
              id="set-api-url"
              label="Endpoint del proveedor (Nubefact / PSE)"
              optional
              error={errors.invoicingApiUrl}
            >
              {(a11y) => (
                <TextInput
                  {...a11y}
                  type="url"
                  inputMode="url"
                  value={form.invoicingApiUrl}
                  onChange={(e) => {
                    setForm({ ...form, invoicingApiUrl: e.target.value })
                    if (errors.invoicingApiUrl) {
                      setErrors((prev) => ({ ...prev, invoicingApiUrl: undefined }))
                    }
                  }}
                  placeholder="https://api.nubefact.com/api/v1/..."
                  className="font-mono-num"
                />
              )}
            </FormField>

            <FormField id="set-api-key" label="Token de autorización" optional>
              {(a11y) => (
                <TextInput
                  {...a11y}
                  type="password"
                  value={form.invoicingApiKey}
                  onChange={(e) => setForm({ ...form, invoicingApiKey: e.target.value })}
                  placeholder="••••••••••••••••"
                  className="font-mono-num"
                />
              )}
            </FormField>

            <div className="space-y-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <FormField id="set-boleta" label="Serie boleta" error={errors.boletaSerie}>
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      maxLength={4}
                      value={form.boletaSerie}
                      onChange={(e) => {
                        setForm({ ...form, boletaSerie: e.target.value.toUpperCase() })
                        if (errors.boletaSerie) setErrors((prev) => ({ ...prev, boletaSerie: undefined }))
                      }}
                      placeholder="B001"
                      className="font-mono-num uppercase"
                    />
                  )}
                </FormField>

                <FormField id="set-boleta-num" label="Sig. N.º boleta">
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      type="number"
                      inputMode="numeric"
                      min="1"
                      value={form.nextBoletaNumber}
                      onChange={(e) =>
                        setForm({ ...form, nextBoletaNumber: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="font-mono-num"
                    />
                  )}
                </FormField>

                <FormField id="set-factura" label="Serie factura" error={errors.facturaSerie}>
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      maxLength={4}
                      value={form.facturaSerie}
                      onChange={(e) => {
                        setForm({ ...form, facturaSerie: e.target.value.toUpperCase() })
                        if (errors.facturaSerie) {
                          setErrors((prev) => ({ ...prev, facturaSerie: undefined }))
                        }
                      }}
                      placeholder="F001"
                      className="font-mono-num uppercase"
                    />
                  )}
                </FormField>

                <FormField id="set-factura-num" label="Sig. N.º factura">
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      type="number"
                      inputMode="numeric"
                      min="1"
                      value={form.nextFacturaNumber}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          nextFacturaNumber: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="font-mono-num"
                    />
                  )}
                </FormField>
              </div>
              <p className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Próxima emisión:{' '}
                <span style={{ color: 'var(--text-secondary)' }}>
                  {(form.boletaSerie || 'B001').toUpperCase()}-
                  {String(Math.max(1, Number(form.nextBoletaNumber) || 1)).padStart(8, '0')}
                </span>{' '}
                ·{' '}
                <span style={{ color: 'var(--text-secondary)' }}>
                  {(form.facturaSerie || 'F001').toUpperCase()}-
                  {String(Math.max(1, Number(form.nextFacturaNumber) || 1)).padStart(8, '0')}
                </span>
              </p>
            </div>
          </div>
        </section>

        {/* Section 5: Catálogo Web y Conexión Externa */}
        <section
          className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-5 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="md:col-span-4 space-y-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">Catálogo Web (API Externa)</h2>
              <span
                className={cn(
                  'inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border',
                  form.publicCatalogEnabled
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                )}
              >
                <Globe className="w-3 h-3" />
                {form.publicCatalogEnabled ? 'Activo' : 'Inactivo'}
              </span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Expone solo tus productos activos y precios públicos mediante un endpoint JSON seguro, ocultando costos,
              proveedores y datos privados.
            </p>
          </div>

          <div className="md:col-span-8 panel p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <p className="text-xs font-semibold">Habilitar conexión de Catálogo Web</p>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Permite que una landing page o catálogo externo consulte tu inventario en tiempo real.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(form.publicCatalogEnabled)}
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    publicCatalogEnabled: !prev.publicCatalogEnabled,
                  }))
                }
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
                  form.publicCatalogEnabled ? 'bg-emerald-600' : 'bg-neutral-300'
                )}
              >
                <span
                  className={cn(
                    'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition',
                    form.publicCatalogEnabled ? 'translate-x-5' : 'translate-x-0'
                  )}
                />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField
                id="set-public-slug"
                label="Slug de tienda"
                error={errors.publicSlug}
                hint="Identificador en la URL (minúsculas y guiones)"
              >
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    value={form.publicSlug ?? 'joyeria-miryan'}
                    onChange={(e) => {
                      setForm({ ...form, publicSlug: e.target.value.toLowerCase() })
                      if (errors.publicSlug) setErrors((prev) => ({ ...prev, publicSlug: undefined }))
                    }}
                    placeholder="joyeria-miryan"
                    className="font-mono-num"
                  />
                )}
              </FormField>

              <FormField
                id="set-public-whatsapp"
                label="WhatsApp para pedidos web"
                hint="Opcional; si está vacío usa el teléfono de tienda"
              >
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    value={form.publicWhatsapp ?? ''}
                    onChange={(e) => setForm({ ...form, publicWhatsapp: e.target.value })}
                    placeholder="51977567393"
                    className="font-mono-num"
                  />
                )}
              </FormField>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(form.catalogShowStock ?? true)}
                  onChange={(e) => setForm({ ...form, catalogShowStock: e.target.checked })}
                  className="rounded border-neutral-300 accent-amber-700"
                />
                <span>Mostrar cantidad exacta de stock (si no, solo disponible/agotado)</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(form.catalogShowWholesale ?? false)}
                  onChange={(e) => setForm({ ...form, catalogShowWholesale: e.target.checked })}
                  className="rounded border-neutral-300 accent-amber-700"
                />
                <span>Incluir precios por mayor</span>
              </label>
            </div>

            <div
              className="rounded-xl border p-3.5 space-y-2.5"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                  Endpoint JSON público (CORS habilitado)
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <code
                  className="flex-1 text-[11px] font-mono-num px-3 py-2 rounded-lg border overflow-x-auto whitespace-nowrap"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {catalogEndpointUrl}
                </code>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleCopyCatalogUrl}
                    leftIcon={<Copy className="w-3.5 h-3.5" />}
                  >
                    Copiar
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleTestCatalogConnection}
                    disabled={testingCatalogApi}
                  >
                    {testingCatalogApi ? 'Probando...' : 'Probar'}
                  </Button>
                </div>
              </div>
              {catalogTestResult && (
                <p
                  className={cn(
                    'text-[11px] font-medium',
                    catalogTestResult.ok ? 'text-emerald-700' : 'text-amber-800'
                  )}
                >
                  {catalogTestResult.message}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Section 6: Respaldo de datos */}
        <section
          className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-5 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="md:col-span-4 space-y-1">
            <h2 className="text-sm font-semibold">Respaldo y portabilidad</h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Descarga una copia completa de tu tienda (catálogo, ventas, caja y ajustes) en formato JSON.
            </p>
          </div>

          <div className="md:col-span-8 panel p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              <p className="font-semibold">Copia de seguridad local</p>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Ideal antes de limpiar el navegador o migrar a otro dispositivo.
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={handleExportBackup}
              leftIcon={<DownloadSimple className="w-3.5 h-3.5" />}
            >
              Descargar respaldo JSON
            </Button>
          </div>
        </section>

        {/* Sticky Save Bar when dirty */}
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 transition-all',
            isDirty
              ? 'sticky bottom-4 z-20 panel px-5 py-3.5'
              : 'pt-4 border-t'
          )}
          style={{ borderColor: isDirty ? 'var(--brand-accent)' : 'var(--border-subtle)' }}
        >
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {isDirty ? (
              <span className="font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                Tienes cambios sin guardar
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <Check className="w-3.5 h-3.5" />
                Sin cambios pendientes
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isDirty && (
              <Button type="button" variant="secondary" size="md" onClick={handleReset}>
                Descartar
              </Button>
            )}
            <Button type="submit" variant="accent" size="md">
              Guardar configuración
            </Button>
          </div>
        </div>
      </form>
    </div>
  )
}
