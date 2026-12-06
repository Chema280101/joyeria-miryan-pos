import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom'
import {
  SquaresFour,
  Storefront,
  Package,
  Wallet,
  Receipt,
  ChartBar,
  SlidersHorizontal,
  SignOut,
  List,
  X,
  CheckCircle,
  WarningCircle,
  Info,
  SidebarSimple,
  ShoppingBag,
  Users,
  Palette,
  BookmarkSimple,
  Truck,
  ArrowsLeftRight,
  ArrowCounterClockwise,
} from '@phosphor-icons/react'
import { useBoutiqueStore } from '@/store/useBoutiqueStore'
import { buttonStyles } from '@/components/ui/Button'
import { cn, formatCurrency } from '@/lib/utils'

interface NavGroup {
  title: string
  items: {
    to: string
    label: string
    icon: typeof SquaresFour
    badge?: string | number
    badgeTone?: 'accent' | 'warn' | 'neutral'
  }[]
}

export function MainLayout({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    if (!mobileOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [mobileOpen])
  const {
    settings,
    cashSessions,
    products,
    sales,
    layaways,
    cart,
    logout,
    toast,
    clearToast,
    userEmail,
  } = useBoutiqueStore()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const openSession = cashSessions.find((s) => s.status === 'OPEN')
  const lowStockCount = products.filter((p) => p.stock <= p.minStock).length
  const activeLayawaysCount = layaways.filter((l) => l.status === 'ACTIVE').length
  const cartQty = cart.reduce((acc, c) => acc + c.qty, 0)
  const todayStr = new Date().toISOString().slice(0, 10)
  const todaySales = sales.filter((s) => s.createdAt.slice(0, 10) === todayStr)
  const todayTotal = todaySales.reduce((acc, s) => acc + s.total, 0)

  const navGroups: NavGroup[] = [
    {
      title: 'Mostrador',
      items: [
        {
          to: '/pos',
          label: 'Punto de venta',
          icon: Storefront,
          badge: cartQty > 0 ? cartQty : undefined,
          badgeTone: 'accent',
        },
        {
          to: '/caja',
          label: 'Arqueo de caja',
          icon: Wallet,
        },
        {
          to: '/dashboard',
          label: 'Resumen del día',
          icon: SquaresFour,
        },
      ],
    },
    {
      title: 'Ventas & Clientes',
      items: [
        {
          to: '/ventas',
          label: 'Ventas y boletas',
          icon: Receipt,
          badge: todaySales.length > 0 ? todaySales.length : undefined,
          badgeTone: 'neutral',
        },
        {
          to: '/separados',
          label: 'Separados',
          icon: BookmarkSimple,
          badge: activeLayawaysCount > 0 ? activeLayawaysCount : undefined,
          badgeTone: 'accent',
        },
        {
          to: '/devoluciones',
          label: 'Devoluciones',
          icon: ArrowCounterClockwise,
        },
        {
          to: '/clientes',
          label: 'Clientes',
          icon: Users,
        },
      ],
    },
    {
      title: 'Inventario & Compras',
      items: [
        {
          to: '/inventario',
          label: 'Inventario',
          icon: Package,
          badge: lowStockCount > 0 ? `${lowStockCount} bajo` : undefined,
          badgeTone: 'warn',
        },
        {
          to: '/kardex',
          label: 'Kardex y conteo',
          icon: ArrowsLeftRight,
        },
        {
          to: '/proveedores',
          label: 'Proveedores',
          icon: Truck,
        },
      ],
    },
    {
      title: 'Análisis & Sistema',
      items: [
        {
          to: '/reportes',
          label: 'Reportes',
          icon: ChartBar,
        },
        {
          to: '/componentes',
          label: 'Estudio UI',
          icon: Palette,
        },
      ],
    },
  ]

  const routeMeta: Record<string, { section: string; label: string }> = {
    '/pos': { section: 'Mostrador', label: 'Punto de venta' },
    '/caja': { section: 'Mostrador', label: 'Arqueo de caja' },
    '/dashboard': { section: 'Mostrador', label: 'Resumen del día' },
    '/ventas': { section: 'Ventas & Clientes', label: 'Ventas y boletas' },
    '/separados': { section: 'Ventas & Clientes', label: 'Separados y reservas' },
    '/devoluciones': { section: 'Ventas & Clientes', label: 'Cambios y devoluciones' },
    '/clientes': { section: 'Ventas & Clientes', label: 'Clientes' },
    '/inventario': { section: 'Inventario & Compras', label: 'Inventario' },
    '/kardex': { section: 'Inventario & Compras', label: 'Kardex y conteo físico' },
    '/proveedores': { section: 'Inventario & Compras', label: 'Proveedores y compras' },
    '/reportes': { section: 'Análisis & Sistema', label: 'Reportes' },
    '/componentes': { section: 'Análisis & Sistema', label: 'Estudio de Componentes' },
    '/ajustes': { section: 'Tienda', label: 'Configuración' },
  }

  const currentRoute = routeMeta[pathname] ?? { section: 'Tienda', label: settings.storeName }
  const todayFormatted = new Date().toLocaleDateString('es-PE', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })

  const initials = (settings.storeName || 'AB')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const renderBadge = (badge: string | number, tone: 'accent' | 'warn' | 'neutral' = 'neutral') => {
    if (tone === 'accent') {
      return (
        <span
          className="font-mono-num text-[10.5px] font-bold px-1.5 py-0.5 rounded-[4px] leading-none text-white"
          style={{ backgroundColor: 'var(--brand-accent)' }}
        >
          {badge}
        </span>
      )
    }
    if (tone === 'warn') {
      return (
        <span className="font-mono-num text-[10.5px] font-bold px-1.5 py-0.5 rounded-[4px] leading-none bg-amber-100 text-amber-900 border border-amber-300">
          {badge}
        </span>
      )
    }
    return (
      <span
        className="font-mono-num text-[10.5px] font-semibold px-1.5 py-0.5 rounded-[4px] leading-none border"
        style={{
          backgroundColor: 'var(--bg-subtle)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-rail-muted)',
        }}
      >
        {badge}
      </span>
    )
  }

  return (
    <div
      className="min-h-dvh flex flex-col lg:flex-row"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Mobile Header */}
      <header
        className="lg:hidden print:hidden flex items-center justify-between px-4 h-14 border-b sticky top-0 z-30"
        style={{
          backgroundColor: 'var(--brand-accent)',
          borderColor: 'var(--brand-accent-hover)',
          color: '#ffffff',
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
            className="w-11 h-11 rounded-[5px] border border-white/25 bg-black/15 flex items-center justify-center cursor-pointer shrink-0 text-white touch-manipulation"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <List className="w-4 h-4" />}
          </button>
          {settings.logoUrl && (
            <img
              src={settings.logoUrl}
              alt={settings.storeName}
              className="w-8 h-8 rounded-[5px] object-cover border border-white/30 shrink-0 bg-black"
            />
          )}
          <div className="min-w-0">
            <p className="font-heading text-sm font-bold truncate leading-tight text-white">
              {settings.storeName}
            </p>
            <p className="text-[11px] truncate leading-tight text-white/85 font-mono-num">
              {openSession ? 'Caja abierta' : 'Caja cerrada'} · {formatCurrency(todayTotal, settings.currency)}
            </p>
          </div>
        </div>

        {pathname !== '/pos' && (
          <Link
            to="/pos"
            className={buttonStyles({ variant: 'primary', size: 'sm', className: 'shrink-0' })}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Cobrar{cartQty > 0 ? ` (${cartQty})` : ''}</span>
          </Link>
        )}
      </header>

      {/* Architectural White Catalog Rail with Red Brand Header */}
      <aside
        className={cn(
          'print:hidden fixed inset-y-0 left-0 z-40 flex flex-col transition-[width,transform] duration-150 lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0 shrink-0 border-r select-none',
          collapsed ? 'lg:w-[68px] w-64' : 'w-64',
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        )}
        style={{
          backgroundColor: 'var(--bg-rail)',
          borderColor: 'var(--border-rail)',
          color: 'var(--text-rail)',
          boxShadow: '2px 0 12px -4px rgba(17, 19, 21, 0.06)',
        }}
      >
        {/* Store Identity Block in Signal Red (h-14 aligned with Topbar) */}
        <div
          className={cn(
            'h-14 px-3.5 border-b flex items-center shrink-0',
            collapsed ? 'justify-center' : 'justify-between gap-2'
          )}
          style={{
            backgroundColor: 'var(--brand-accent)',
            borderColor: 'var(--brand-accent-hover)',
            color: '#ffffff',
          }}
        >
          <div className={cn('flex items-center gap-2.5 min-w-0', collapsed && 'justify-center')}>
            {settings.logoUrl ? (
              <img
                src={settings.logoUrl}
                alt={settings.storeName}
                className="w-8 h-8 rounded-[5px] object-cover border border-white/30 shrink-0 bg-black"
              />
            ) : (
              <div
                className="w-8 h-8 rounded-[5px] flex items-center justify-center shrink-0 font-heading text-xs font-bold tracking-tight text-white bg-black/25 border border-white/25"
              >
                {initials || 'JM'}
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0">
                <p className="font-heading text-sm font-bold leading-tight truncate text-white">
                  {settings.storeName}
                </p>
                <p
                  className="text-[11px] leading-tight truncate mt-0.5 text-white/85"
                >
                  {settings.subtitle}
                </p>
              </div>
            )}
          </div>

          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              title="Contraer barra lateral"
              aria-label="Contraer barra lateral"
              className="hidden lg:flex w-7 h-7 items-center justify-center rounded-[5px] hover:bg-black/15 transition-colors cursor-pointer shrink-0 text-white/90"
            >
              <SidebarSimple className="w-4 h-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="hidden lg:flex justify-center pt-2.5 pb-1">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              title="Expandir barra lateral"
              aria-label="Expandir barra lateral"
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              style={{ color: 'var(--text-rail-muted)' }}
            >
              <SidebarSimple className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation Links */}
        <nav aria-label="Navegación principal" className="flex-1 px-2.5 py-3.5 space-y-4 overflow-y-auto">
          {navGroups.map((group, groupIndex) => (
            <div
              key={group.title}
              className={cn(
                'space-y-1',
                !collapsed && groupIndex > 0 && 'pt-3 border-t'
              )}
              style={!collapsed && groupIndex > 0 ? { borderColor: 'var(--border-rail)' } : undefined}
            >
              {!collapsed ? (
                <p
                  className="px-2.5 pb-1 text-[10.5px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--text-rail-muted)', opacity: 0.72 }}
                >
                  {group.title}
                </p>
              ) : (
                groupIndex > 0 && (
                  <div
                    className="mx-2 my-2 border-t"
                    style={{ borderColor: 'var(--border-rail)' }}
                  />
                )
              )}

              {group.items.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    title={collapsed ? item.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'relative flex items-center rounded-[5px] text-[13px] border transition-colors duration-150 cursor-pointer min-h-[44px] lg:min-h-[38px] touch-manipulation',
                        collapsed ? 'justify-center px-2' : 'justify-between px-2.5',
                        isActive ? 'font-bold' : 'font-medium border-transparent hover:bg-[var(--bg-rail-hover)]'
                      )
                    }
                    style={({ isActive }) =>
                      isActive
                        ? {
                            backgroundColor: 'var(--bg-rail-active)',
                            borderColor: 'var(--brand-accent)',
                            color: 'var(--text-rail)',
                            boxShadow: 'var(--shadow-card)',
                          }
                        : {
                            color: 'var(--text-rail-muted)',
                          }
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className="w-4 h-4 shrink-0"
                            weight={isActive ? 'fill' : 'regular'}
                            style={{
                              color: isActive ? 'var(--brand-accent)' : 'currentColor',
                            }}
                          />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </div>

                        {!collapsed && item.to === '/caja' && (
                          <span
                            title={openSession ? 'Caja abierta' : 'Caja cerrada'}
                            className={cn(
                              'w-2 h-2 rounded-full shrink-0',
                              openSession ? 'bg-emerald-500' : 'bg-zinc-300'
                            )}
                          />
                        )}

                        {!collapsed &&
                          item.badge !== undefined &&
                          renderBadge(item.badge, item.badgeTone)}
                      </>
                    )}
                  </NavLink>
                )
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Utility Footer: Settings + Operator */}
        <div
          className="px-2.5 py-2.5 border-t space-y-2 shrink-0"
          style={{ borderColor: 'var(--border-rail)' }}
        >
          <NavLink
            to="/ajustes"
            title={collapsed ? 'Configuración' : undefined}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                'relative flex items-center rounded-[5px] text-[13px] border transition-colors duration-150 cursor-pointer min-h-[44px] lg:min-h-[38px] touch-manipulation',
                collapsed ? 'justify-center px-2' : 'gap-2.5 px-2.5',
                isActive ? 'font-bold' : 'font-medium border-transparent hover:bg-[var(--bg-rail-hover)]'
              )
            }
            style={({ isActive }) =>
              isActive
                ? {
                    backgroundColor: 'var(--bg-rail-active)',
                    borderColor: 'var(--brand-accent)',
                    color: 'var(--text-rail)',
                    boxShadow: 'var(--shadow-card)',
                  }
                : {
                    color: 'var(--text-rail-muted)',
                  }
            }
          >
            {({ isActive }) => (
              <>
                <SlidersHorizontal
                  className="w-4 h-4 shrink-0"
                  weight={isActive ? 'fill' : 'regular'}
                  style={{
                    color: isActive ? 'var(--brand-accent)' : 'currentColor',
                  }}
                />
                {!collapsed && <span className="truncate">Configuración</span>}
              </>
            )}
          </NavLink>

          <div
            className={cn(
              'flex items-center pt-1.5 border-t',
              collapsed ? 'justify-center px-1' : 'justify-between gap-2 px-2'
            )}
            style={{ borderColor: 'var(--border-rail)' }}
          >
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate" style={{ color: 'var(--text-rail)' }}>
                  {userEmail || 'Cajera principal'}
                </p>
                <p className="font-mono-num text-[10px] truncate" style={{ color: 'var(--text-rail-muted)' }}>
                  RUC {settings.ruc || '—'}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={handleLogout}
              title="Salir de turno"
              aria-label="Salir de turno"
              className="w-10 h-10 lg:w-8 lg:h-8 flex items-center justify-center rounded-[5px] hover:bg-[var(--bg-rail-hover)] transition-colors cursor-pointer shrink-0 touch-manipulation"
              style={{ color: 'var(--text-rail-muted)' }}
            >
              <SignOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Scrim */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Main Column: Desktop Topbar + Page Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Operational Topbar */}
        <header
          className="hidden lg:flex print:hidden h-14 sticky top-0 z-20 border-b px-6 lg:px-8 items-center justify-between gap-4 shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          {/* Left: Route context + Today's date */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-1.5 text-xs min-w-0">
              <span style={{ color: 'var(--text-muted)' }}>{currentRoute.section}</span>
              <span style={{ color: 'var(--border-strong)' }}>/</span>
              <span className="font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                {currentRoute.label}
              </span>
            </div>

            <span
              aria-hidden="true"
              className="h-3.5 w-px shrink-0"
              style={{ backgroundColor: 'var(--border-subtle)' }}
            />

            <span
              className="text-xs capitalize truncate"
              style={{ color: 'var(--text-muted)' }}
            >
              {todayFormatted}
            </span>
          </div>

          {/* Right: Live counter telemetry + quick POS action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/caja"
              className="inline-flex items-center gap-2 h-8 px-3 rounded-md border text-xs transition-colors hover:bg-[var(--bg-muted)]"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <span
                className={cn(
                  'w-2 h-2 rounded-full shrink-0',
                  openSession ? 'bg-emerald-500' : 'bg-zinc-400'
                )}
              />
              <span className="font-medium">
                {openSession ? 'Caja abierta' : 'Caja cerrada'}
              </span>
              <span
                className="font-mono-num text-[11px]"
                style={{ color: 'var(--text-muted)' }}
              >
                {openSession
                  ? formatCurrency(openSession.openingCash, settings.currency)
                  : 'Abrir'}
              </span>
            </Link>

            <Link
              to="/ventas"
              className="inline-flex items-center gap-2 h-8 px-3 rounded-md border text-xs transition-colors hover:bg-[var(--bg-muted)]"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <span style={{ color: 'var(--text-muted)' }}>Hoy</span>
              <span className="font-mono-num font-semibold">
                {formatCurrency(todayTotal, settings.currency)}
              </span>
              <span
                className="font-mono-num text-[11px]"
                style={{ color: 'var(--text-muted)' }}
              >
                ({todaySales.length})
              </span>
            </Link>

            {pathname !== '/pos' && (
              <Link
                to="/pos"
                className={buttonStyles({ variant: 'accent', size: 'sm' })}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Cobrar{cartQty > 0 ? ` (${cartQty})` : ''}</span>
              </Link>
            )}
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:px-8 lg:py-6 max-w-[1560px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Tactile Toast */}
      {toast && (
        <div
          role="status"
          onClick={clearToast}
          className="fixed bottom-20 xl:bottom-5 right-4 sm:right-5 z-50 px-4 py-3 border text-xs font-semibold cursor-pointer flex items-center gap-2.5 max-w-sm"
          style={{
            borderRadius: 'var(--radius-control)',
            backgroundColor: toast.type === 'error' ? '#fef2f2' : 'var(--brand-primary)',
            color: toast.type === 'error' ? '#991b1b' : '#ffffff',
            borderColor: toast.type === 'error' ? '#fecaca' : 'var(--brand-primary)',
            boxShadow: 'var(--shadow-elevated)',
          }}
        >
          {toast.type === 'error' ? (
            <WarningCircle className="w-4 h-4 text-red-600 shrink-0" />
          ) : toast.type === 'info' ? (
            <Info className="w-4 h-4 text-sky-300 shrink-0" />
          ) : (
            <CheckCircle
              className="w-4 h-4 shrink-0"
              style={{ color: 'var(--brand-accent)' }}
            />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  )
}
