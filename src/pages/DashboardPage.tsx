import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ShoppingBag,
  Warning,
  PencilSimple,
  Check,
  X,
  Receipt,
} from '@phosphor-icons/react'
import { useBoutiqueStore, type Sale, type SinglePaymentMethod } from '@/store/useBoutiqueStore'
import { Button, buttonStyles } from '@/components/ui/Button'
import { TextInput } from '@/components/ui/FormField'
import { DataTable } from '@/components/ui/DataTable'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SaleReceiptModal } from '@/components/SaleReceiptModal'
import { cn, formatCurrency, formatDateTime, PAYMENT_CHANNELS } from '@/lib/utils'

export function DashboardPage() {
  const { sales, products, cashSessions, expenses, settings, updateSettings, showToast } =
    useBoutiqueStore()

  const openSession = cashSessions.find((s) => s.status === 'OPEN')
  const [scope, setScope] = useState<'TODAY' | 'SESSION'>('TODAY')
  const [editingGoal, setEditingGoal] = useState(false)
  const [goalInput, setGoalInput] = useState(String(settings.dailyGoal ?? 600))
  const [previewSale, setPreviewSale] = useState<Sale | null>(null)

  const todayDate = new Date()
  const todayStr = todayDate.toISOString().slice(0, 10)
  const yesterdayDate = new Date(todayDate)
  yesterdayDate.setDate(yesterdayDate.getDate() - 1)
  const yesterdayStr = yesterdayDate.toISOString().slice(0, 10)

  const sessionStart = openSession?.openedAt || todayStr

  const periodSales = useMemo(() => {
    if (scope === 'SESSION' && openSession) {
      return sales.filter((s) => s.createdAt >= openSession.openedAt)
    }
    return sales.filter((s) => s.createdAt.slice(0, 10) === todayStr)
  }, [sales, scope, openSession, todayStr])

  const yesterdaySales = useMemo(
    () => sales.filter((s) => s.createdAt.slice(0, 10) === yesterdayStr),
    [sales, yesterdayStr]
  )

  const sumByMethod = (list: Sale[], method: SinglePaymentMethod) =>
    list.reduce(
      (acc, sale) =>
        acc +
        sale.paymentBreakdown
          .filter((b) => b.method === method)
          .reduce((a, b) => a + b.amount, 0),
      0
    )

  const totalPeriod = periodSales.reduce((acc, s) => acc + s.total, 0)
  const totalYesterday = yesterdaySales.reduce((acc, s) => acc + s.total, 0)
  const vsYesterdayPct =
    totalYesterday > 0 ? Math.round(((totalPeriod - totalYesterday) / totalYesterday) * 100) : null

  const yapeTotal = sumByMethod(periodSales, 'YAPE')
  const plinTotal = sumByMethod(periodSales, 'PLIN')
  const cashTotal = sumByMethod(periodSales, 'CASH')
  const cardTotal = sumByMethod(periodSales, 'CARD') + sumByMethod(periodSales, 'TRANSFER')

  const periodExpenses = useMemo(
    () =>
      expenses.filter((e) =>
        scope === 'SESSION' && openSession
          ? e.sessionId === openSession.id || e.createdAt >= openSession.openedAt
          : e.createdAt.slice(0, 10) === todayStr ||
            (openSession && e.sessionId === openSession.id)
      ),
    [expenses, scope, openSession, todayStr]
  )

  const cashExpenses = periodExpenses
    .filter((e) => e.paymentMethod === 'CASH')
    .reduce((acc, e) => acc + e.amount, 0)

  const openingCash = openSession?.openingCash || 0
  const drawerCash = openingCash + cashTotal - cashExpenses

  const avgTicket = periodSales.length > 0 ? totalPeriod / periodSales.length : 0

  const productCostMap = useMemo(() => {
    const map = new Map<string, number>()
    products.forEach((p) => map.set(p.id, p.cost || 0))
    return map
  }, [products])

  const estimatedProfit = useMemo(() => {
    return periodSales.reduce((acc, sale) => {
      const itemsCost = sale.items.reduce(
        (sum, item) => sum + (productCostMap.get(item.productId) ?? 0) * item.qty,
        0
      )
      return acc + (sale.total - itemsCost)
    }, 0)
  }, [periodSales, productCostMap])

  const dailyGoal = Math.max(1, settings.dailyGoal ?? 600)
  const goalProgressPct = Math.min(100, Math.round((totalPeriod / dailyGoal) * 100))

  const internalCount = periodSales.filter((s) => s.documentType === 'INTERNAL').length
  const fiscalCount = periodSales.filter((s) => s.documentType !== 'INTERNAL').length
  const lowStockProducts = products.filter((p) => p.stock <= p.minStock)

  const topProducts = useMemo(() => {
    const map = new Map<
      string,
      { productId: string; name: string; qty: number; revenue: number; imageUrl?: string }
    >()
    const imgMap = new Map(products.map((p) => [p.id, p.imageUrl]))
    periodSales.forEach((sale) => {
      sale.items.forEach((item) => {
        const existing = map.get(item.productId)
        if (existing) {
          existing.qty += item.qty
          existing.revenue += item.total
        } else {
          map.set(item.productId, {
            productId: item.productId,
            name: item.productName,
            qty: item.qty,
            revenue: item.total,
            imageUrl: imgMap.get(item.productId),
          })
        }
      })
    })
    return Array.from(map.values())
      .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)
      .slice(0, 4)
  }, [periodSales, products])

  const pct = (val: number) => (totalPeriod > 0 ? Math.round((val / totalPeriod) * 100) : 0)

  const todayLabel = todayDate.toLocaleDateString('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  const formatTimeOnly = (iso: string) =>
    new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })

  const handleSaveGoal = (e: FormEvent) => {
    e.preventDefault()
    const num = Number(goalInput)
    if (Number.isNaN(num) || num <= 0) {
      showToast('Ingresa una meta válida mayor a 0', 'error')
      return
    }
    updateSettings({ dailyGoal: Math.round(num) })
    setEditingGoal(false)
    showToast('Meta diaria actualizada')
  }

  const channelCards = [
    {
      label: PAYMENT_CHANNELS.YAPE.label,
      amount: yapeTotal,
      share: pct(yapeTotal),
      sub: 'Billetera digital',
      color: PAYMENT_CHANNELS.YAPE.color,
    },
    {
      label: PAYMENT_CHANNELS.PLIN.label,
      amount: plinTotal,
      share: pct(plinTotal),
      sub: 'Billetera digital',
      color: PAYMENT_CHANNELS.PLIN.color,
    },
    {
      label: 'Efectivo en gaveta',
      amount: drawerCash,
      share: pct(cashTotal),
      sub: openSession
        ? `Base ${formatCurrency(openingCash, settings.currency)} + Cobros ${formatCurrency(cashTotal, settings.currency)} − Gastos ${formatCurrency(cashExpenses, settings.currency)}`
        : `Cobros ${formatCurrency(cashTotal, settings.currency)} − Gastos ${formatCurrency(cashExpenses, settings.currency)}`,
      color: PAYMENT_CHANNELS.CASH.color,
    },
    {
      label: 'Tarjeta / Transf.',
      amount: cardTotal,
      share: pct(cardTotal),
      sub: 'POS o abono en cuenta',
      color: PAYMENT_CHANNELS.CARD.color,
    },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-heading text-2xl font-bold tracking-tight">Resumen del día</h1>
            <span
              className="text-xs font-semibold px-2.5 py-0.5 rounded-full border"
              style={{
                backgroundColor: openSession ? '#ecfdf5' : 'var(--bg-muted)',
                borderColor: openSession ? '#a7f3d0' : 'var(--border-subtle)',
                color: openSession ? '#065f46' : 'var(--text-secondary)',
              }}
            >
              {openSession ? 'Caja abierta' : 'Caja cerrada'}
            </span>
          </div>
          <p className="text-xs capitalize mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {todayLabel} · {settings.storeName}
            {scope === 'SESSION' && openSession ? ` · Turno desde ${formatTimeOnly(sessionStart)}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {openSession && (
            <SegmentedControl
              value={scope}
              onChange={(val) => setScope(val)}
              ariaLabel="Filtrar período"
              options={[
                { value: 'TODAY', label: 'Hoy' },
                { value: 'SESSION', label: 'Turno actual' },
              ]}
            />
          )}

          <Link to="/caja" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
            Arqueo de caja
          </Link>
          <Link to="/pos" className={buttonStyles({ variant: 'accent', size: 'md' })}>
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Ir al punto de venta</span>
          </Link>
        </div>
      </div>

      {/* Hero Total + Unified 2x2 Channel Metric Strip */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div
          className="xl:col-span-5 panel border-t-[3px] p-6 flex flex-col justify-between"
          style={{
            borderColor: 'var(--border-strong)',
            borderTopColor: 'var(--brand-accent)',
            boxShadow: 'var(--shadow-elevated)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              {scope === 'SESSION' && openSession ? 'Ingresos del turno' : 'Ingresos totales hoy'}
            </span>
          </div>

          <div className="my-4 space-y-3.5">
            <div>
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <p
                  className="font-mono-num text-3xl sm:text-4xl font-bold tracking-tight"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {formatCurrency(totalPeriod, settings.currency)}
                </p>
                {vsYesterdayPct !== null && scope === 'TODAY' && (
                  <span
                    className={cn(
                      'font-mono-num text-xs font-bold px-2 py-0.5 rounded-[4px] border',
                      vsYesterdayPct >= 0
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-rose-50 text-rose-800 border-rose-200'
                    )}
                  >
                    {vsYesterdayPct >= 0 ? '+' : ''}
                    {vsYesterdayPct}% vs. ayer
                  </span>
                )}
              </div>
              <p className="text-xs mt-1 font-mono-num" style={{ color: 'var(--text-muted)' }}>
                {periodSales.length}{' '}
                {periodSales.length === 1 ? 'operación registrada' : 'operaciones registradas'}
              </p>
            </div>

            {/* Ticket promedio y ganancia bruta estimada */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div
                className="rounded-[5px] px-3 py-2.5 border"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
              >
                <p className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                  Ticket promedio
                </p>
                <p className="font-mono-num text-sm font-bold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                  {formatCurrency(avgTicket, settings.currency)}
                </p>
              </div>
              <div
                className="rounded-[5px] px-3 py-2.5 border"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
              >
                <p className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                  Ganancia est.
                </p>
                <p className="font-mono-num text-sm font-bold text-emerald-700 mt-0.5">
                  {formatCurrency(estimatedProfit, settings.currency)}
                </p>
              </div>
            </div>

            {/* Meta diaria con barra de progreso */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs">
                {editingGoal ? (
                  <form onSubmit={handleSaveGoal} noValidate className="flex items-center gap-1.5 w-full">
                    <span style={{ color: 'var(--text-muted)' }}>Meta:</span>
                    <TextInput
                      compact
                      type="number"
                      inputMode="numeric"
                      min="1"
                      value={goalInput}
                      onChange={(e) => setGoalInput(e.target.value)}
                      aria-label="Meta diaria"
                      wrapperClassName="w-24"
                      className="font-mono-num min-h-[30px] py-0.5 px-2"
                      autoFocus
                    />
                    <button
                      type="submit"
                      aria-label="Guardar meta"
                      className="w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-control)] bg-emerald-100 text-emerald-800 hover:bg-emerald-200 cursor-pointer touch-manipulation"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingGoal(false)}
                      aria-label="Cancelar edición"
                      className="w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-control)] bg-zinc-100 text-zinc-700 hover:bg-zinc-200 cursor-pointer touch-manipulation"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setGoalInput(String(dailyGoal))
                        setEditingGoal(true)
                      }}
                      className="inline-flex items-center gap-1.5 hover:underline cursor-pointer font-medium"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <span>Meta diaria: {formatCurrency(dailyGoal, settings.currency)}</span>
                      <PencilSimple className="w-3 h-3 opacity-80" />
                    </button>
                    <span className="font-mono-num font-bold" style={{ color: 'var(--brand-accent)' }}>
                      {goalProgressPct}%
                    </span>
                  </>
                )}
              </div>
              <div className="h-2 rounded-full overflow-hidden border" style={{ backgroundColor: 'var(--bg-muted)', borderColor: 'var(--border-subtle)' }}>
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${goalProgressPct}%`,
                    backgroundColor: goalProgressPct >= 100 ? '#059669' : 'var(--brand-accent)',
                  }}
                />
              </div>
            </div>
          </div>

          <div
            className="flex flex-wrap items-center gap-2 pt-3 border-t text-xs"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <span
              className="px-2.5 py-1 rounded-[4px] border font-semibold"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {internalCount} Notas internas
            </span>
            <span
              className="px-2.5 py-1 rounded-[4px] font-semibold text-white"
              style={{ backgroundColor: 'var(--brand-accent)' }}
            >
              {fiscalCount} Boletas / Facturas
            </span>
          </div>
        </div>

        <div
          className="xl:col-span-7 metric-strip grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {channelCards.map((card, idx) => (
            <div
              key={card.label}
              className={cn(
                'p-5 flex flex-col justify-between gap-3',
                idx % 2 === 1 && 'sm:border-l',
                idx >= 2 && 'sm:border-t'
              )}
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: card.color }}
                  />
                  {card.label}
                </span>
                <span className="font-mono-num text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  {card.share}%
                </span>
              </div>

              <div>
                <p className="font-mono-num text-xl font-bold tracking-tight">
                  {formatCurrency(card.amount, settings.currency)}
                </p>
                <p
                  className="text-xs mt-1 leading-snug"
                  style={{ color: 'var(--text-muted)' }}
                  title={card.sub}
                >
                  {card.sub}
                </p>
                <div
                  className="mt-3 h-1 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--bg-muted)' }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${card.share}%`, backgroundColor: card.color }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom 2 Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 panel overflow-hidden">
          <div
            className="px-5 py-3.5 border-b flex items-center justify-between"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <h2 className="font-heading text-base font-bold">Últimas operaciones</h2>
            <Link
              to="/ventas"
              className="text-xs font-semibold hover:underline inline-flex items-center gap-1"
              style={{ color: 'var(--brand-accent)' }}
            >
              <span>Ver historial</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <DataTable<Sale>
            data={periodSales.slice(0, 7)}
            keyExtractor={(s) => s.id}
            compact
            embedded
            onRowClick={(sale) => setPreviewSale(sale)}
            emptyTitle="Aún no se han registrado ventas en este período"
            columns={[
              {
                key: 'time',
                header: 'Hora',
                cellClassName: 'font-mono-num whitespace-nowrap',
                render: (sale) => (
                  <span style={{ color: 'var(--text-muted)' }}>
                    {formatTimeOnly(sale.createdAt)}
                  </span>
                ),
              },
              {
                key: 'doc',
                header: 'Comprobante',
                cellClassName: 'whitespace-nowrap',
                render: (sale) => (
                  <>
                    <span className="font-mono-num font-semibold">
                      {sale.fiscalSeriesNumber || sale.saleNumber}
                    </span>
                    <span
                      className="ml-2 text-xs px-2 py-0.5 rounded-full font-semibold"
                      style={
                        sale.documentType === 'INTERNAL'
                          ? {
                              backgroundColor: 'var(--bg-muted)',
                              color: 'var(--text-secondary)',
                            }
                          : {
                              backgroundColor: 'var(--brand-accent-soft)',
                              color: 'var(--brand-accent-text)',
                            }
                      }
                    >
                      {sale.documentType === 'INTERNAL' ? 'Nota' : sale.documentType}
                    </span>
                  </>
                ),
              },
              {
                key: 'customer',
                header: 'Cliente / Detalle',
                cellClassName: 'max-w-[240px]',
                render: (sale) => (
                  <>
                    <p className="font-semibold truncate">{sale.customerName}</p>
                    <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                      {sale.items.map((i) => `${i.qty}× ${i.productName}`).join(', ')}
                    </p>
                  </>
                ),
              },
              {
                key: 'method',
                header: 'Medio',
                cellClassName: 'whitespace-nowrap',
                render: (sale) => (
                  <div className="flex flex-wrap items-center gap-1">
                    {sale.paymentBreakdown.map((b, i) => {
                      const info = PAYMENT_CHANNELS[b.method]
                      return (
                        <span
                          key={`${b.method}-${i}`}
                          className="text-xs font-semibold px-2 py-0.5 rounded-md"
                          style={{ backgroundColor: info.bgSoft, color: info.color }}
                        >
                          {info.shortLabel}
                        </span>
                      )
                    })}
                  </div>
                ),
              },
              {
                key: 'total',
                header: 'Importe',
                align: 'right',
                cellClassName: 'font-mono-num font-bold whitespace-nowrap',
                render: (sale) => formatCurrency(sale.total, settings.currency),
              },
            ]}
          />
        </div>

        {/* Right Column: Low Stock + Top Products + Turn Expenses */}
        <div className="lg:col-span-4 space-y-5">
          {/* Low Stock Watchlist */}
          <div className="panel overflow-hidden">
            <div
              className="px-5 py-3.5 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <h2 className="font-heading text-base font-bold">Piezas por reponer</h2>
              <Link
                to="/inventario"
                className="text-xs font-semibold hover:underline"
                style={{ color: 'var(--brand-accent)' }}
              >
                Inventario
              </Link>
            </div>

            {lowStockProducts.length === 0 ? (
              <div className="p-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                Todo tu catálogo tiene stock saludable.
              </div>
            ) : (
              <div className="p-3 space-y-2">
                {lowStockProducts.map((p) => (
                  <Link
                    key={p.id}
                    to="/inventario"
                    className="p-3 rounded-lg border flex items-center justify-between gap-3 text-xs hover:border-black/25 transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {p.imageUrl && (
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          className="w-10 h-10 rounded-lg object-cover border shrink-0"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        />
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{p.name}</p>
                        <p className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
                          {p.sku} · Stock: {p.stock} / mín. {p.minStock}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`font-mono-num text-xs font-bold px-2.5 py-1 rounded-full inline-flex items-center gap-1 shrink-0 ${
                        p.stock === 0
                          ? 'bg-red-100 text-red-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      <Warning className="w-3 h-3" />
                      {p.stock === 0 ? 'Agotado' : p.stock}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Top Products Today */}
          <div className="panel overflow-hidden">
            <div
              className="px-5 py-3.5 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <h2 className="font-heading text-base font-bold">Lo más vendido</h2>
              <span className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
                Top {topProducts.length}
              </span>
            </div>

            {topProducts.length === 0 ? (
              <div className="p-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                Aún no hay piezas vendidas en este período.
              </div>
            ) : (
              <div className="divide-y text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                {topProducts.map((tp, idx) => (
                  <div key={tp.productId} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="font-mono-num text-xs font-semibold w-5 shrink-0"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{tp.name}</p>
                        <p className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
                          {tp.qty} {tp.qty === 1 ? 'unidad' : 'unidades'}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono-num font-bold shrink-0">
                      {formatCurrency(tp.revenue, settings.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Petty Cash Expenses Summary */}
          {periodExpenses.length > 0 && (
            <div className="panel overflow-hidden">
              <div
                className="px-5 py-3.5 border-b flex items-center justify-between"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-red-700" />
                  <h2 className="font-heading text-base font-bold">Salidas del turno</h2>
                </div>
                <Link
                  to="/caja"
                  className="text-xs font-semibold hover:underline"
                  style={{ color: 'var(--brand-accent)' }}
                >
                  Ver caja
                </Link>
              </div>
              <div className="divide-y text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                {periodExpenses.slice(0, 4).map((exp) => {
                  const badge = PAYMENT_CHANNELS[exp.paymentMethod]
                  return (
                    <div key={exp.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{exp.description}</p>
                        <span
                          className="inline-block text-[11px] font-semibold px-1.5 py-0.5 rounded mt-0.5"
                          style={{ backgroundColor: badge.bgSoft, color: badge.color }}
                        >
                          {badge.shortLabel}
                        </span>
                      </div>
                      <span className="font-mono-num font-bold text-red-700 shrink-0">
                        −{formatCurrency(exp.amount, settings.currency)}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick Voucher Preview Modal */}
      <SaleReceiptModal
        sale={previewSale}
        onClose={() => setPreviewSale(null)}
        labelledBy="dash-preview-title"
        primaryAction={
          previewSale?.documentType === 'INTERNAL' ? (
            <Link
              to="/ventas"
              className={buttonStyles({ variant: 'accent', size: 'md', fullWidth: true })}
            >
              Emitir boleta o factura en Ventas
            </Link>
          ) : undefined
        }
      />
    </div>
  )
}
