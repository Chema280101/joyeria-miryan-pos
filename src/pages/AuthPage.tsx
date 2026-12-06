import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Envelope, Lock } from '@phosphor-icons/react'
import { useBoutiqueStore } from '@/store/useBoutiqueStore'
import { Button } from '@/components/ui/Button'
import { FormField, TextInput } from '@/components/ui/FormField'
import { formatCurrency, formatDateTime } from '@/lib/utils'

export function AuthPage() {
  const [email, setEmail] = useState('caja@joyeriamiryan.pe')
  const [password, setPassword] = useState('')
  const [emailError, setEmailError] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { settings, products, cashSessions, sales, loginDemo, loginSupabase } = useBoutiqueStore()
  const navigate = useNavigate()

  const openSession = cashSessions.find((s) => s.status === 'OPEN')
  const lastClosed = cashSessions.find((s) => s.status === 'CLOSED')
  const lowStockCount = products.filter((p) => p.stock <= p.minStock).length
  const todayStr = new Date().toISOString().slice(0, 10)
  const todaySalesCount = sales.filter((s) => s.createdAt.slice(0, 10) === todayStr).length

  const initials = (settings.storeName || 'JM')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')

  const validateEmail = (value: string) => {
    const trimmed = value.trim()
    if (!trimmed) return 'Ingresa tu correo electrónico.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return 'Ingresa un correo electrónico válido (ej. nombre@tienda.pe).'
    }
    return ''
  }

  const handleDemoEnter = () => {
    const err = validateEmail(email)
    if (err) {
      setEmailError(err)
      return
    }
    loginDemo(email.trim())
    navigate('/pos')
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    const err = validateEmail(email)
    if (err) {
      setEmailError(err)
      return
    }
    setEmailError('')

    if (!password) {
      handleDemoEnter()
      return
    }
    setLoading(true)
    try {
      await loginSupabase(email.trim(), password)
      navigate('/pos')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Credenciales inválidas. Verifica tu contraseña o usa el acceso de prueba.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="min-h-screen grid grid-cols-1 lg:grid-cols-12"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Left: Architectural Terminal Status Panel */}
      <div
        className="hidden lg:flex lg:col-span-5 xl:col-span-6 flex-col justify-between p-10 xl:p-14 border-r"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        <div
          className="inline-flex items-center gap-3.5 px-4 py-3 rounded-[6px] self-start border"
          style={{
            backgroundColor: 'var(--brand-accent)',
            borderColor: 'var(--brand-accent-hover)',
            color: '#ffffff',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          {settings.logoUrl ? (
            <img
              src={settings.logoUrl}
              alt={settings.storeName}
              className="w-10 h-10 rounded-[5px] object-cover border border-white/30 bg-black"
            />
          ) : (
            <div className="w-10 h-10 rounded-[5px] flex items-center justify-center font-heading text-base font-bold text-white bg-black/25 border border-white/25">
              {initials || 'JM'}
            </div>
          )}
          <div>
            <p className="font-heading text-xl font-bold leading-tight text-white">
              {settings.storeName}
            </p>
            <p className="text-xs text-white/85">
              {settings.subtitle}
            </p>
          </div>
        </div>

        <div className="max-w-md space-y-5">
          <h1 className="font-heading text-3xl font-bold leading-tight">
            Estado de tienda
          </h1>

          {/* Operational Ledger Rows */}
          <dl
            className="divide-y border rounded-[6px] px-4 text-[13px]"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-subtle)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="py-3.5 flex items-center justify-between gap-4">
              <dt style={{ color: 'var(--text-muted)' }}>Estado de caja</dt>
              <dd className="font-semibold inline-flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${
                    openSession ? 'bg-emerald-600' : 'bg-zinc-400'
                  }`}
                />
                {openSession
                  ? `Abierta (${formatDateTime(openSession.openedAt)})`
                  : 'Cerrada'}
              </dd>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <dt style={{ color: 'var(--text-muted)' }}>Ventas de hoy</dt>
              <dd className="font-mono-num font-bold" style={{ color: 'var(--brand-accent)' }}>
                {todaySalesCount} {todaySalesCount === 1 ? 'operación' : 'operaciones'}
              </dd>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <dt style={{ color: 'var(--text-muted)' }}>Catálogo</dt>
              <dd className="font-mono-num font-semibold">
                {products.length} piezas
                {lowStockCount > 0 ? ` · ${lowStockCount} por reponer` : ''}
              </dd>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <dt style={{ color: 'var(--text-muted)' }}>Series SUNAT</dt>
              <dd className="font-mono-num font-semibold">
                {settings.boletaSerie} / {settings.facturaSerie}
              </dd>
            </div>

            {lastClosed && (
              <div className="py-3.5 flex items-center justify-between gap-4">
                <dt style={{ color: 'var(--text-muted)' }}>Último cierre</dt>
                <dd className="font-mono-num font-semibold">
                  {formatCurrency(lastClosed.declaredCash || 0, settings.currency)}
                </dd>
              </div>
            )}
          </dl>
        </div>

        <div
          className="text-xs pt-6 border-t font-mono-num"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
        >
          {settings.razonSocial} · RUC {settings.ruc}
        </div>
      </div>

      {/* Right: Clean Login Form */}
      <div className="lg:col-span-7 xl:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-5">
          {/* Mobile Brand Header */}
          <div className="lg:hidden flex items-center gap-3 pb-2">
            {settings.logoUrl ? (
              <img
                src={settings.logoUrl}
                alt={settings.storeName}
                className="w-10 h-10 rounded-lg object-cover border border-black/10 shrink-0"
              />
            ) : (
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center font-heading text-base font-bold text-white"
                style={{ backgroundColor: 'var(--brand-accent)' }}
              >
                {initials || 'JM'}
              </div>
            )}
            <div>
              <p className="font-heading text-xl font-semibold leading-tight">
                {settings.storeName}
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {settings.subtitle}
              </p>
            </div>
          </div>

          <div
            className="panel p-6 sm:p-8 space-y-6 border-t-[3px]"
            style={{
              borderTopColor: 'var(--brand-accent)',
              boxShadow: 'var(--shadow-elevated)',
            }}
          >
            <div>
              <h2 className="font-heading text-2xl font-bold tracking-tight">
                Ingresar al mostrador
              </h2>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <FormField
                id="email"
                label="Correo electrónico"
                required
                error={emailError}
              >
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    type="email"
                    inputMode="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      if (emailError) setEmailError(validateEmail(e.target.value))
                    }}
                    onBlur={() => setEmailError(validateEmail(email))}
                    placeholder="nombre@tienda.pe"
                    leftAddon={<Envelope className="w-4 h-4" />}
                  />
                )}
              </FormField>

              <FormField
                id="password"
                label="Contraseña"
                rightLabel="Opcional en modo demo"
                hint="Déjalo vacío para ingresar con los datos de prueba."
              >
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    leftAddon={<Lock className="w-4 h-4" />}
                  />
                )}
              </FormField>

              {error && (
                <div
                  role="alert"
                  className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
                >
                  {error}
                </div>
              )}

              <Button
                type="submit"
                variant="accent"
                size="lg"
                fullWidth
                loading={loading}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                {loading ? 'Ingresando...' : 'Entrar al Punto de Venta'}
              </Button>
            </form>

            <div
              className="pt-4 border-t flex items-center justify-between gap-3"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Acceso rápido sin contraseña
              </span>
              <Button variant="secondary" size="sm" onClick={handleDemoEnter}>
                Modo Demo
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
