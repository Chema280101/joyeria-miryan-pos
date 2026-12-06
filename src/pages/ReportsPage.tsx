import { useMemo, useState } from 'react'
import { DownloadSimple, Printer } from '@phosphor-icons/react'
import { useBoutiqueStore, type SinglePaymentMethod } from '@/store/useBoutiqueStore'
import { Button } from '@/components/ui/Button'
import { DataTable } from '@/components/ui/DataTable'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { PaymentBrandIcon } from '@/components/ui/PaymentBrandIcon'
import { formatCurrency, PAYMENT_CHANNELS } from '@/lib/utils'

type ReportPeriod = 'TODAY' | '7D' | 'MONTH' | 'ALL'

const PERIOD_OPTIONS: { value: ReportPeriod; label: string }[] = [
  { value: 'TODAY', label: 'Hoy' },
  { value: '7D', label: '7 días' },
  { value: 'MONTH', label: 'Este mes' },
  { value: 'ALL', label: 'Todo' },
]

export function ReportsPage() {
  const { sales, products, expenses, settings, showToast } = useBoutiqueStore()
  const [period, setPeriod] = useState<ReportPeriod>('ALL')

  const methods: { id: SinglePaymentMethod; label: string; color: string }[] = (
    ['YAPE', 'PLIN', 'CASH', 'CARD', 'TRANSFER'] as const
  ).map((id) => ({
    id,
    label: PAYMENT_CHANNELS[id].label,
    color: PAYMENT_CHANNELS[id].color,
  }))

  const { periodSales, periodExpenses } = useMemo(() => {
    const now = new Date()
    const todayStr = now.toISOString().slice(0, 10)
    const monthStr = todayStr.slice(0, 7)
    const sevenDaysAgo = new Date(now)
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6)
    const sevenDaysStr = sevenDaysAgo.toISOString().slice(0, 10)

    const matchDate = (iso: string) => {
      const d = iso.slice(0, 10)
      if (period === 'TODAY') return d === todayStr
      if (period === '7D') return d >= sevenDaysStr
      if (period === 'MONTH') return d.startsWith(monthStr)
      return true
    }

    return {
      periodSales: sales.filter((s) => matchDate(s.createdAt)),
      periodExpenses: expenses.filter((e) => matchDate(e.createdAt)),
    }
  }, [sales, expenses, period])

  const statsByMethod = (m: SinglePaymentMethod) => {
    let amount = 0
    let count = 0
    for (const s of periodSales) {
      const matched = s.paymentBreakdown.filter((b) => b.method === m)
      if (matched.length > 0) {
        count += 1
        amount += matched.reduce((a, b) => a + b.amount, 0)
      }
    }
    return { amount, count }
  }

  const totalRevenue = periodSales.reduce((acc, s) => acc + s.total, 0)
  const totalDiscounts = periodSales.reduce((acc, s) => acc + (s.discount || 0), 0)
  const avgTicket = periodSales.length > 0 ? totalRevenue / periodSales.length : 0
  const internalRevenue = periodSales
    .filter((s) => s.documentType === 'INTERNAL')
    .reduce((acc, s) => acc + s.total, 0)
  const fiscalRevenue = periodSales
    .filter((s) => s.documentType !== 'INTERNAL')
    .reduce((acc, s) => acc + s.total, 0)

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])

  const realizedCost = useMemo(
    () =>
      periodSales.reduce(
        (acc, sale) =>
          acc +
          sale.items.reduce(
            (sum, item) => sum + (productMap.get(item.productId)?.cost ?? 0) * item.qty,
            0
          ),
        0
      ),
    [periodSales, productMap]
  )

  const realizedGrossProfit = totalRevenue - realizedCost
  const totalExpenses = periodExpenses.reduce((acc, e) => acc + e.amount, 0)
  const estimatedNetProfit = realizedGrossProfit - totalExpenses
  const realizedMarginPct =
    totalRevenue > 0 ? Math.round((realizedGrossProfit / totalRevenue) * 100) : 0

  const inventoryValue = products.reduce((acc, p) => acc + p.price * p.stock, 0)
  const inventoryCost = products.reduce((acc, p) => acc + p.cost * p.stock, 0)
  const potentialMargin = inventoryValue - inventoryCost

  const categoryValuation = settings.categories.map((cat) => {
    const items = products.filter((p) => p.category === cat)
    const units = items.reduce((a, p) => a + p.stock, 0)
    const cost = items.reduce((a, p) => a + p.cost * p.stock, 0)
    const retail = items.reduce((a, p) => a + p.price * p.stock, 0)
    const marginPct = retail > 0 ? Math.round(((retail - cost) / retail) * 100) : 0
    return { cat, refs: items.length, units, cost, retail, marginPct }
  })

  // Sales by Category in selected period
  const categorySales = useMemo(() => {
    const map = new Map<string, { cat: string; units: number; revenue: number }>()
    settings.categories.forEach((cat) => map.set(cat, { cat, units: 0, revenue: 0 }))
    periodSales.forEach((sale) => {
      sale.items.forEach((item) => {
        const cat = productMap.get(item.productId)?.category || 'Otros'
        const curr = map.get(cat) || { cat, units: 0, revenue: 0 }
        curr.units += item.qty
        curr.revenue += item.total
        map.set(cat, curr)
      })
    })
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue)
  }, [periodSales, productMap, settings.categories])

  // Top Selling Products in selected period
  const topProducts = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; qty: number; revenue: number; profit: number }
    >()
    periodSales.forEach((sale) => {
      sale.items.forEach((item) => {
        const unitCost = productMap.get(item.productId)?.cost ?? 0
        const itemProfit = item.total - unitCost * item.qty
        const curr = map.get(item.productId)
        if (curr) {
          curr.qty += item.qty
          curr.revenue += item.total
          curr.profit += itemProfit
        } else {
          map.set(item.productId, {
            id: item.productId,
            name: item.productName,
            qty: item.qty,
            revenue: item.total,
            profit: itemProfit,
          })
        }
      })
    })
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue || b.qty - a.qty)
      .slice(0, 5)
  }, [periodSales, productMap])

  // Last 7 days daily sales bar chart
  const dailyTrend = useMemo(() => {
    const days: { dateStr: string; label: string; total: number; count: number }[] = []
    const base = new Date()
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(base)
      d.setDate(d.getDate() - i)
      const dateStr = d.toISOString().slice(0, 10)
      const daySales = sales.filter((s) => s.createdAt.slice(0, 10) === dateStr)
      const label = d.toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric' })
      days.push({
        dateStr,
        label,
        total: daySales.reduce((acc, s) => acc + s.total, 0),
        count: daySales.length,
      })
    }
    const maxTotal = Math.max(1, ...days.map((d) => d.total))
    return { days, maxTotal }
  }, [sales])

  const exportCsv = () => {
    const header = [
      'Nro',
      'Fecha',
      'Cliente',
      'Tipo Comprobante',
      'Serie SUNAT',
      'Metodos',
      'Descuento',
      'Total',
    ]
    const rows = periodSales.map((s) => [
      s.saleNumber,
      s.createdAt,
      `"${s.customerName.replace(/"/g, '""')}"`,
      s.documentType,
      s.fiscalSeriesNumber || '',
      `"${s.paymentBreakdown.map((b) => `${b.method}:${b.amount}`).join(' | ')}"`,
      (s.discount || 0).toFixed(2),
      s.total.toFixed(2),
    ])
    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `reporte-ventas-${period.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    showToast(`Exportadas ${periodSales.length} ventas a CSV`)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">Reportes</h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Ventas, márgenes y valorización de inventario
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedControl<ReportPeriod>
            value={period}
            onChange={(val) => setPeriod(val)}
            ariaLabel="Seleccionar período de reporte"
            options={PERIOD_OPTIONS}
          />

          <Button
            variant="secondary"
            size="md"
            onClick={() => window.print()}
            leftIcon={<Printer className="w-3.5 h-3.5" />}
          >
            Imprimir
          </Button>
          <Button
            variant="secondary"
            size="md"
            onClick={exportCsv}
            disabled={periodSales.length === 0}
            leftIcon={<DownloadSimple className="w-3.5 h-3.5" />}
          >
            Exportar CSV
          </Button>
        </div>
      </div>

      {/* Period Performance Metric Strip */}
      <div className="metric-strip metric-strip-grid grid grid-cols-2 lg:grid-cols-4">
        <div className="p-4 space-y-1">
          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Ventas del período
          </p>
          <div className="flex items-baseline gap-2 flex-wrap">
            <p className="font-mono-num text-2xl font-bold tracking-tight">
              {formatCurrency(totalRevenue, settings.currency)}
            </p>
            <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {periodSales.length} {periodSales.length === 1 ? 'op' : 'ops'}
            </span>
          </div>
          <p className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Ticket prom. {formatCurrency(avgTicket, settings.currency)}
          </p>
        </div>

        <div className="p-4 space-y-1">
          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Comprobantes (CPE)
          </p>
          <p className="font-mono-num text-2xl font-bold tracking-tight">
            {formatCurrency(fiscalRevenue, settings.currency)}
          </p>
          <p className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Notas internas {formatCurrency(internalRevenue, settings.currency)}
          </p>
        </div>

        <div className="p-4 space-y-1">
          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Costo y gastos
          </p>
          <p className="font-mono-num text-2xl font-bold tracking-tight">
            {formatCurrency(realizedCost + totalExpenses, settings.currency)}
          </p>
          <p className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Costo {formatCurrency(realizedCost, settings.currency)} · Gastos{' '}
            {formatCurrency(totalExpenses, settings.currency)}
            {totalDiscounts > 0 ? ` · Desc. ${formatCurrency(totalDiscounts, settings.currency)}` : ''}
          </p>
        </div>

        <div className="p-4 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Utilidad neta estimada
            </p>
            <span
              className="font-mono-num text-[11px] font-semibold px-1.5 py-0.5 rounded"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--text-secondary)',
              }}
            >
              {realizedMarginPct}%
            </span>
          </div>
          <p
            className="font-mono-num text-2xl font-bold tracking-tight"
            style={{
              color: estimatedNetProfit >= 0 ? 'var(--text-primary)' : '#b91c1c',
            }}
          >
            {formatCurrency(estimatedNetProfit, settings.currency)}
          </p>
          <p className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Bruta {formatCurrency(realizedGrossProfit, settings.currency)}
          </p>
        </div>
      </div>

      {/* 7-Day Trend + Top Selling Products */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 panel p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-base font-bold">Últimos 7 días calendario</h2>
            <span className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
              Total semana:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                {formatCurrency(
                  dailyTrend.days.reduce((a, d) => a + d.total, 0),
                  settings.currency
                )}
              </strong>
            </span>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2 items-end h-36 pt-4 min-w-[340px]">
            {dailyTrend.days.map((day) => {
              const hasSales = day.total > 0
              const heightPct = hasSales
                ? Math.max(8, Math.round((day.total / dailyTrend.maxTotal) * 100))
                : 0
              const shortAmount =
                day.total >= 1000
                  ? `${settings.currency === 'USD' ? '$' : 'S/'}${(day.total / 1000).toFixed(1)}k`
                  : formatCurrency(day.total, settings.currency)
              return (
                <div
                  key={day.dateStr}
                  className="group flex flex-col items-center gap-1.5 h-full justify-end"
                  title={`${day.label}: ${formatCurrency(day.total, settings.currency)} (${day.count} ops)`}
                >
                  <span
                    className="font-mono-num text-[10px] sm:text-[11px] font-semibold"
                    style={{ color: hasSales ? 'var(--text-primary)' : 'var(--text-muted)' }}
                  >
                    {hasSales ? shortAmount : '—'}
                  </span>
                  <div className="w-full flex-1 flex items-end justify-center">
                    {hasSales ? (
                      <div
                        className="w-full max-w-[32px] rounded-t-md transition-all duration-200 group-hover:opacity-100"
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor: 'var(--brand-accent)',
                          opacity: 0.88,
                        }}
                      />
                    ) : (
                      <div
                        className="w-full max-w-[32px] h-[2px] rounded-full"
                        style={{ backgroundColor: 'var(--border-subtle)' }}
                      />
                    )}
                  </div>
                  <span
                    className="text-[10px] sm:text-xs capitalize truncate max-w-full"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {day.label}
                  </span>
                </div>
              )
            })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 panel overflow-hidden">
          <div
            className="px-5 py-4 border-b flex items-center justify-between"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <h2 className="font-heading text-base font-bold">Top piezas vendidas</h2>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              En período
            </span>
          </div>

          {topProducts.length === 0 ? (
            <div className="p-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              No hay ventas en el período seleccionado.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] text-xs">
              {topProducts.map((tp, idx) => (
                <div key={tp.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="font-mono-num text-xs font-semibold w-5 shrink-0"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{tp.name}</p>
                      <p className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {tp.qty} {tp.qty === 1 ? 'unidad' : 'unidades'} · Gan.{' '}
                        {formatCurrency(tp.profit, settings.currency)}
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
      </div>

      {/* Analytical DataTables */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 panel overflow-hidden">
          <div
            className="px-5 py-4 border-b"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <h2 className="font-heading text-base font-bold">Recaudación por medio de pago</h2>
          </div>
          <DataTable
            data={methods.map((m) => {
              const { amount, count } = statsByMethod(m.id)
              const pct = totalRevenue > 0 ? Math.round((amount / totalRevenue) * 100) : 0
              return { ...m, amount, count, pct }
            })}
            keyExtractor={(m) => m.id}
            compact
            embedded
            columns={[
              {
                key: 'label',
                header: 'Medio',
                render: (m) => (
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <PaymentBrandIcon method={m.id} size="xs" />
                    {m.label}
                  </span>
                ),
              },
              {
                key: 'count',
                header: 'Ops',
                align: 'right',
                sortable: true,
                sortValue: (m) => m.count,
                cellClassName: 'font-mono-num',
                render: (m) => <span style={{ color: 'var(--text-muted)' }}>{m.count}</span>,
              },
              {
                key: 'pct',
                header: 'Participación',
                cellClassName: 'w-36',
                render: (m) => (
                  <div className="flex items-center gap-2">
                    <div
                      className="h-2 flex-1 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--bg-muted)' }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${m.pct}%`, backgroundColor: m.color }}
                      />
                    </div>
                    <span className="font-mono-num text-xs w-9 text-right">{m.pct}%</span>
                  </div>
                ),
              },
              {
                key: 'amount',
                header: 'Importe',
                align: 'right',
                sortable: true,
                sortValue: (m) => m.amount,
                cellClassName: 'font-mono-num font-bold',
                render: (m) => formatCurrency(m.amount, settings.currency),
              },
            ]}
          />
        </div>

        <div className="lg:col-span-6 panel overflow-hidden">
          <div
            className="px-5 py-4 border-b"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <h2 className="font-heading text-base font-bold">Ventas por categoría</h2>
          </div>
          <DataTable
            data={categorySales}
            keyExtractor={(row) => row.cat}
            compact
            embedded
            columns={[
              {
                key: 'cat',
                header: 'Categoría',
                sortable: true,
                sortValue: (row) => row.cat,
                render: (row) => <span className="font-semibold">{row.cat}</span>,
              },
              {
                key: 'units',
                header: 'Uds.',
                align: 'right',
                sortable: true,
                sortValue: (row) => row.units,
                cellClassName: 'font-mono-num',
                render: (row) => row.units,
              },
              {
                key: 'share',
                header: 'Peso',
                cellClassName: 'w-32',
                render: (row) => {
                  const share = totalRevenue > 0 ? Math.round((row.revenue / totalRevenue) * 100) : 0
                  return (
                    <div className="flex items-center gap-2">
                      <div
                        className="h-2 flex-1 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--bg-muted)' }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${share}%`, backgroundColor: 'var(--brand-primary)' }}
                        />
                      </div>
                      <span className="font-mono-num text-xs w-9 text-right">{share}%</span>
                    </div>
                  )
                },
              },
              {
                key: 'revenue',
                header: 'Vendido',
                align: 'right',
                sortable: true,
                sortValue: (row) => row.revenue,
                cellClassName: 'font-mono-num font-bold',
                render: (row) => formatCurrency(row.revenue, settings.currency),
              },
            ]}
          />
        </div>
      </div>

      {/* Current Inventory Valuation Section */}
      <div className="space-y-3 pt-2">
        <div>
          <h2 className="font-heading text-lg font-bold tracking-tight">Estado actual del inventario</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Stock disponible en tienda (independiente del período)
          </p>
        </div>

        <div className="metric-strip grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]">
          <div className="p-4 space-y-1">
            <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Stock a precio de venta
            </p>
            <p className="font-mono-num text-2xl font-bold tracking-tight">
              {formatCurrency(inventoryValue, settings.currency)}
            </p>
            <p className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {products.reduce((acc, p) => acc + p.stock, 0)} unidades en vitrina
            </p>
          </div>

          <div className="p-4 space-y-1">
            <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Costo invertido
            </p>
            <p className="font-mono-num text-2xl font-bold tracking-tight">
              {formatCurrency(inventoryCost, settings.currency)}
            </p>
            <p className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {products.length} referencias activas
            </p>
          </div>

          <div className="p-4 space-y-1">
            <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Utilidad bruta proyectada
            </p>
            <p className="font-mono-num text-2xl font-bold tracking-tight">
              {formatCurrency(potentialMargin, settings.currency)}
            </p>
            <p className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {inventoryValue > 0
                ? `Margen medio ${Math.round((potentialMargin / inventoryValue) * 100)}%`
                : '—'}
            </p>
          </div>
        </div>

        <div className="panel overflow-hidden">
          <div
            className="px-5 py-4 border-b"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <h3 className="font-heading text-base font-bold">Valorización por línea</h3>
          </div>
          <DataTable
            data={categoryValuation}
            keyExtractor={(row) => row.cat}
            compact
            embedded
            columns={[
              {
                key: 'cat',
                header: 'Categoría',
                sortable: true,
                sortValue: (row) => row.cat,
                render: (row) => (
                  <>
                    <span className="font-semibold">{row.cat}</span>
                    <span
                      className="ml-1.5 font-mono-num text-xs"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      ({row.refs})
                    </span>
                  </>
                ),
              },
              {
                key: 'units',
                header: 'Uds.',
                align: 'right',
                sortable: true,
                sortValue: (row) => row.units,
                cellClassName: 'font-mono-num',
                render: (row) => row.units,
              },
              {
                key: 'cost',
                header: 'Costo',
                align: 'right',
                sortable: true,
                sortValue: (row) => row.cost,
                cellClassName: 'font-mono-num',
                render: (row) => (
                  <span style={{ color: 'var(--text-muted)' }}>
                    {formatCurrency(row.cost, settings.currency)}
                  </span>
                ),
              },
              {
                key: 'retail',
                header: 'Valor venta',
                align: 'right',
                sortable: true,
                sortValue: (row) => row.retail,
                cellClassName: 'font-mono-num font-bold',
                render: (row) => formatCurrency(row.retail, settings.currency),
              },
              {
                key: 'marginPct',
                header: 'Margen',
                align: 'right',
                sortable: true,
                sortValue: (row) => row.marginPct,
                cellClassName: 'font-mono-num',
                render: (row) => (
                  <span
                    className="px-2 py-0.5 rounded-full text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {row.marginPct}%
                  </span>
                ),
              },
            ]}
          />
        </div>
      </div>
    </div>
  )
}
