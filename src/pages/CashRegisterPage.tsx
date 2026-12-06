import { useMemo, useState, type FormEvent } from 'react'
import {
  Plus,
  Lock,
  Trash,
  Printer,
  CaretDown,
  CaretUp,
  Coins,
  X,
  CheckCircle,
  Warning,
} from '@phosphor-icons/react'
import { useBoutiqueStore, type Expense, type SinglePaymentMethod } from '@/store/useBoutiqueStore'
import { Button } from '@/components/ui/Button'
import { FormField, SelectInput, TextareaInput, TextInput } from '@/components/ui/FormField'
import { DataTable } from '@/components/ui/DataTable'
import { Modal } from '@/components/ui/Modal'
import { PaymentBrandIcon } from '@/components/ui/PaymentBrandIcon'
import { cn, formatCurrency, formatDateTime, PAYMENT_CHANNELS } from '@/lib/utils'

const QUICK_EXPENSE_CONCEPTS = [
  'Bolsas / empaque',
  'Movilidad / taxi',
  'Envío / delivery',
  'Agua / tienda',
]

const BILL_DENOMINATIONS = [200, 100, 50, 20, 10]
const COIN_DENOMINATIONS = [5, 2, 1, 0.5, 0.2, 0.1]
const DENOMINATIONS = [...BILL_DENOMINATIONS, ...COIN_DENOMINATIONS]

export function CashRegisterPage() {
  const {
    cashSessions,
    sales,
    layaways,
    expenses,
    settings,
    openCashSession,
    closeCashSession,
    addExpense,
    deleteExpense,
    showToast,
  } = useBoutiqueStore()

  const openSession = cashSessions.find((s) => s.status === 'OPEN')
  const closedSessions = cashSessions.filter((s) => s.status === 'CLOSED')

  const [openingInput, setOpeningInput] = useState('150')
  const [openingError, setOpeningError] = useState('')
  const [declaredCashInput, setDeclaredCashInput] = useState('')
  const [declaredError, setDeclaredError] = useState('')
  const [closeNotes, setCloseNotes] = useState('')
  const [confirmDiff, setConfirmDiff] = useState(false)

  // Denomination counter
  const [counterOpen, setCounterOpen] = useState(false)
  const [denomCounts, setDenomCounts] = useState<Record<number, string>>({})

  // Print summary modal
  const [printModalOpen, setPrintModalOpen] = useState(false)

  // Expenses form
  const [expDesc, setExpDesc] = useState('')
  const [expAmount, setExpAmount] = useState('')
  const [expMethod, setExpMethod] = useState<SinglePaymentMethod>('CASH')
  const [expErrors, setExpErrors] = useState<{ desc?: string; amount?: string }>({})
  const [expPage, setExpPage] = useState(1)
  const [confirmDeleteExpId, setConfirmDeleteExpId] = useState<string | null>(null)

  const currencySymbol = settings.currency === 'USD' ? '$' : 'S/'

  const sessionStart = openSession?.openedAt || new Date().toISOString().slice(0, 10)
  const sessionSales = sales.filter((s) => !s.layawayId && s.createdAt >= sessionStart)
  const sessionLayawayPayments = layaways.flatMap((lay) =>
    lay.payments.filter((p) =>
      openSession ? p.sessionId === openSession.id || (!p.sessionId && p.createdAt >= sessionStart) : false
    )
  )
  const sessionExpenses = expenses.filter(
    (e) => !openSession || e.sessionId === openSession.id || e.createdAt >= sessionStart
  )

  const sumMethod = (m: SinglePaymentMethod) =>
    sessionSales.reduce(
      (acc, s) =>
        acc +
        s.paymentBreakdown
          .filter((b) => b.method === m)
          .reduce((a, b) => a + b.amount, 0),
      0
    ) +
    sessionLayawayPayments
      .filter((p) => p.method === m)
      .reduce((acc, p) => acc + p.amount, 0)

  const sumExpensesByMethod = (m: SinglePaymentMethod) =>
    sessionExpenses
      .filter((e) => e.paymentMethod === m)
      .reduce((acc, e) => acc + e.amount, 0)

  const yapeSales = sumMethod('YAPE')
  const plinSales = sumMethod('PLIN')
  const cashSales = sumMethod('CASH')
  const cardTotal = sumMethod('CARD') + sumMethod('TRANSFER')
  const totalSalesAmount =
    sessionSales.reduce((acc, s) => acc + s.total, 0) +
    sessionLayawayPayments.reduce((acc, p) => acc + p.amount, 0)

  const yapeExpenses = sumExpensesByMethod('YAPE')
  const plinExpenses = sumExpensesByMethod('PLIN')
  const cashExpenses = sumExpensesByMethod('CASH')
  const totalExpenses = sessionExpenses.reduce((acc, e) => acc + e.amount, 0)

  const yapeNet = Number((yapeSales - yapeExpenses).toFixed(2))
  const plinNet = Number((plinSales - plinExpenses).toFixed(2))

  const openingCash = openSession?.openingCash || 0
  const expectedCash = Number((openingCash + cashSales - cashExpenses).toFixed(2))

  const hasDeclared = declaredCashInput.trim() !== ''
  const declaredNum = Number(declaredCashInput) || 0
  const cashDiff = Number((declaredNum - expectedCash).toFixed(2))

  const denomTotal = useMemo(
    () =>
      Number(
        DENOMINATIONS.reduce((acc, d) => acc + d * Math.max(0, Number(denomCounts[d]) || 0), 0).toFixed(
          2
        )
      ),
    [denomCounts]
  )

  const handleDenomChange = (denom: number, val: string) => {
    const clean = val.replace(/\D/g, '')
    const next = { ...denomCounts, [denom]: clean }
    setDenomCounts(next)
    const nextTotal = Number(
      DENOMINATIONS.reduce((acc, d) => acc + d * Math.max(0, Number(next[d]) || 0), 0).toFixed(2)
    )
    setDeclaredCashInput(nextTotal > 0 ? nextTotal.toFixed(2) : '')
    setDeclaredError('')
    setConfirmDiff(false)
  }

  const handleOpen = (e: FormEvent) => {
    e.preventDefault()
    const val = Number(openingInput)
    if (openingInput.trim() === '' || Number.isNaN(val) || val < 0) {
      setOpeningError('Ingresa un monto válido (0 o mayor).')
      return
    }
    setOpeningError('')
    openCashSession(val)
    showToast('Turno de caja iniciado')
  }

  const handleClose = (e: FormEvent) => {
    e.preventDefault()
    const val = Number(declaredCashInput)
    if (!hasDeclared || Number.isNaN(val) || val < 0) {
      setDeclaredError('Ingresa el efectivo físico contado en gaveta.')
      return
    }
    setDeclaredError('')

    if (Math.abs(cashDiff) >= 0.01 && !confirmDiff) {
      setConfirmDiff(true)
      return
    }

    closeCashSession(val, closeNotes.trim())
    setDeclaredCashInput('')
    setCloseNotes('')
    setDenomCounts({})
    setCounterOpen(false)
    setConfirmDiff(false)
    showToast('Turno de caja cerrado')
  }

  const handleAddExpense = (e: FormEvent) => {
    e.preventDefault()
    const amount = Number(expAmount)
    const nextErrors: { desc?: string; amount?: string } = {}
    if (!expDesc.trim()) {
      nextErrors.desc = 'Ingresa el concepto del gasto.'
    }
    if (expAmount.trim() === '' || Number.isNaN(amount) || amount <= 0) {
      nextErrors.amount = 'Ingresa un monto mayor a 0.'
    }
    setExpErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    addExpense(expDesc.trim(), amount, expMethod)
    setExpDesc('')
    setExpAmount('')
    setExpErrors({})
    showToast('Salida registrada')
  }

  const channelSummary = [
    {
      key: 'CASH' as const,
      label: 'Efectivo esperado',
      tag: 'En gaveta',
      amount: expectedCash,
      hint: 'Billetes y monedas en gaveta',
      color: PAYMENT_CHANNELS.CASH.color,
      bgSoft: PAYMENT_CHANNELS.CASH.bgSoft,
      primary: true,
    },
    {
      key: 'YAPE' as const,
      label: PAYMENT_CHANNELS.YAPE.label,
      amount: yapeNet,
      hint:
        yapeExpenses > 0
          ? `Cobros ${formatCurrency(yapeSales, settings.currency)} − Gastos ${formatCurrency(yapeExpenses, settings.currency)}`
          : 'Directo a cuenta Yape',
      color: PAYMENT_CHANNELS.YAPE.color,
      bgSoft: PAYMENT_CHANNELS.YAPE.bgSoft,
      primary: false,
    },
    {
      key: 'PLIN' as const,
      label: PAYMENT_CHANNELS.PLIN.label,
      amount: plinNet,
      hint:
        plinExpenses > 0
          ? `Cobros ${formatCurrency(plinSales, settings.currency)} − Gastos ${formatCurrency(plinExpenses, settings.currency)}`
          : 'Directo a cuenta Plin',
      color: PAYMENT_CHANNELS.PLIN.color,
      bgSoft: PAYMENT_CHANNELS.PLIN.bgSoft,
      primary: false,
    },
    {
      key: 'CARD' as const,
      label: 'Tarjeta / Transf.',
      amount: cardTotal,
      hint: 'POS bancario o transferencia',
      color: PAYMENT_CHANNELS.CARD.color,
      bgSoft: PAYMENT_CHANNELS.CARD.bgSoft,
      primary: false,
    },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-heading text-2xl font-bold tracking-tight">Arqueo de caja</h1>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border"
              style={{
                backgroundColor: openSession ? '#ecfdf5' : 'var(--bg-muted)',
                color: openSession ? '#065f46' : 'var(--text-secondary)',
                borderColor: openSession ? '#a7f3d0' : 'var(--border-subtle)',
              }}
            >
              {openSession ? (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
              ) : (
                <Lock className="w-3 h-3" />
              )}
              <span>{openSession ? 'Turno abierto' : 'Caja cerrada'}</span>
            </span>
          </div>
          <p className="text-xs mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5" style={{ color: 'var(--text-muted)' }}>
            <span>
              {openSession
                ? `Iniciado el ${formatDateTime(openSession.openedAt)}`
                : 'Abre un nuevo turno para contabilizar el sencillo inicial'}
            </span>
            {openSession && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  {sessionSales.length} {sessionSales.length === 1 ? 'venta' : 'ventas'} ·{' '}
                  <strong style={{ color: 'var(--text-secondary)' }}>
                    {formatCurrency(totalSalesAmount, settings.currency)}
                  </strong>{' '}
                  recaudado
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button
            variant="secondary"
            size="md"
            leftIcon={<Printer className="w-3.5 h-3.5" />}
            onClick={() => setPrintModalOpen(true)}
          >
            Imprimir arqueo
          </Button>
        </div>
      </div>

      {/* Unified 4-Channel Metric Strip */}
      <div
        className="metric-strip grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x overflow-hidden"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        {channelSummary.map((item) => (
          <div
            key={item.label}
            className="relative px-5 py-4 space-y-2.5"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: item.primary ? 'var(--bg-ticket)' : 'var(--bg-surface)',
              borderTop: `2.5px solid ${item.color}`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="w-6 h-6 rounded-md flex items-center justify-center shrink-0"
                  style={{ backgroundColor: item.bgSoft, color: item.color }}
                >
                  <PaymentBrandIcon method={item.key} size="xs" />
                </span>
                <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  {item.label}
                </span>
              </div>
              {item.tag && (
                <span
                  className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded"
                  style={{
                    backgroundColor: item.bgSoft,
                    color: item.color,
                  }}
                >
                  {item.tag}
                </span>
              )}
            </div>
            <div>
              <p className="font-mono-num text-2xl font-bold tracking-tight">
                {formatCurrency(item.amount, settings.currency)}
              </p>
              <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                {item.hint}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Reconciliation & Petty Cash */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="panel p-6 space-y-4">
            <div className="pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <h2 className="font-heading text-base font-bold">
                {openSession ? 'Cuadre y cierre de gaveta' : 'Apertura de turno'}
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {openSession
                  ? 'Cuenta los billetes y monedas antes de cerrar.'
                  : 'Registra el fondo inicial de sencillo.'}
              </p>
            </div>

            {openSession && (
              <div
                className="rounded-lg border p-4 space-y-2 text-xs"
                style={{
                  backgroundColor: 'var(--bg-ticket)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex justify-between items-center">
                  <span style={{ color: 'var(--text-secondary)' }}>Fondo inicial (sencillo)</span>
                  <span className="font-mono-num font-medium">
                    {formatCurrency(openingCash, settings.currency)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span style={{ color: 'var(--text-secondary)' }}>
                    <span className="inline-block w-3 text-emerald-700 font-bold">+</span>
                    Ventas en efectivo
                  </span>
                  <span className="font-mono-num font-medium">
                    {formatCurrency(cashSales, settings.currency)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span style={{ color: 'var(--text-secondary)' }}>
                    <span className="inline-block w-3 text-red-700 font-bold">−</span>
                    Salidas en efectivo
                  </span>
                  <span className="font-mono-num font-medium text-red-700">
                    −{formatCurrency(cashExpenses, settings.currency)}
                  </span>
                </div>
                <div
                  className="flex justify-between items-baseline pt-2.5 mt-1 border-t border-dashed font-bold"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <span className="text-xs uppercase tracking-wide" style={{ color: 'var(--text-secondary)' }}>
                    Efectivo que debe haber
                  </span>
                  <span className="font-mono-num text-sm">
                    {formatCurrency(expectedCash, settings.currency)}
                  </span>
                </div>
              </div>
            )}

            {!openSession ? (
              <form onSubmit={handleOpen} noValidate className="space-y-4">
                <FormField
                  id="opening-cash"
                  label="Fondo inicial en efectivo"
                  required
                  hint="Sencillo disponible en gaveta al abrir el turno"
                  error={openingError}
                >
                  {(a11y) => (
                    <TextInput
                      {...a11y}
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      min="0"
                      value={openingInput}
                      onChange={(e) => {
                        setOpeningInput(e.target.value)
                        if (openingError) setOpeningError('')
                      }}
                      placeholder="150.00"
                      leftAddon={currencySymbol}
                      className="font-mono-num font-semibold"
                    />
                  )}
                </FormField>
                <Button type="submit" variant="accent" size="lg" fullWidth>
                  Abrir turno con {formatCurrency(Number(openingInput) || 0, settings.currency)}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleClose} noValidate className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <label
                      htmlFor="declared-cash"
                      className="text-xs font-semibold"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Efectivo físico contado <span className="text-red-600">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setDeclaredCashInput(expectedCash.toFixed(2))
                        setDeclaredError('')
                        setConfirmDiff(false)
                      }}
                      className="px-2.5 py-1 rounded-md text-[11px] font-mono-num font-semibold border cursor-pointer transition-colors hover:opacity-85"
                      style={{
                        backgroundColor: 'var(--brand-accent-soft)',
                        borderColor: 'color-mix(in srgb, var(--brand-accent) 25%, transparent)',
                        color: 'var(--brand-accent-text)',
                      }}
                    >
                      Usar {formatCurrency(expectedCash, settings.currency)}
                    </button>
                  </div>

                  <TextInput
                    id="declared-cash"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min="0"
                    aria-invalid={declaredError ? true : undefined}
                    value={declaredCashInput}
                    onChange={(e) => {
                      setDeclaredCashInput(e.target.value)
                      if (declaredError) setDeclaredError('')
                      if (confirmDiff) setConfirmDiff(false)
                    }}
                    placeholder={expectedCash.toFixed(2)}
                    leftAddon={currencySymbol}
                    className="font-mono-num font-bold"
                  />
                  {declaredError && (
                    <p role="alert" className="text-[11px] font-medium text-red-700">
                      {declaredError}
                    </p>
                  )}
                </div>

                {/* Denomination Counter Accordion */}
                <div
                  className="rounded-lg border overflow-hidden"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-subtle)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setCounterOpen((prev) => !prev)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold cursor-pointer hover:bg-black/[0.02] transition-colors"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Coins className="w-3.5 h-3.5" />
                      <span>Contar por billetes y monedas</span>
                    </span>
                    <span className="inline-flex items-center gap-2 font-mono-num">
                      {denomTotal > 0 && (
                        <span style={{ color: 'var(--brand-accent)' }}>
                          {formatCurrency(denomTotal, settings.currency)}
                        </span>
                      )}
                      {counterOpen ? (
                        <CaretUp className="w-4 h-4" />
                      ) : (
                        <CaretDown className="w-4 h-4" />
                      )}
                    </span>
                  </button>

                  {counterOpen && (
                    <div
                      className="p-3.5 border-t space-y-3 bg-white"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="space-y-1.5">
                        <p
                          className="text-[10px] font-semibold uppercase tracking-wider"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Billetes
                        </p>
                        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                          {BILL_DENOMINATIONS.map((d) => {
                            const hasCount = Number(denomCounts[d]) > 0
                            return (
                              <label
                                key={d}
                                className="flex items-center justify-between gap-1 px-2 py-1.5 rounded-md border text-xs transition-colors"
                                style={{
                                  borderColor: hasCount ? 'var(--brand-accent)' : 'var(--border-subtle)',
                                  backgroundColor: hasCount ? 'var(--brand-accent-soft)' : 'var(--bg-subtle)',
                                }}
                              >
                                <span className="font-mono-num font-semibold text-[11px]">
                                  {currencySymbol}{d}
                                </span>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={denomCounts[d] || ''}
                                  onChange={(e) => handleDenomChange(d, e.target.value)}
                                  placeholder="0"
                                  className="w-8 text-right font-mono-num text-xs font-bold bg-transparent focus:outline-none"
                                />
                              </label>
                            )
                          })}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <p
                          className="text-[10px] font-semibold uppercase tracking-wider"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Monedas
                        </p>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                          {COIN_DENOMINATIONS.map((d) => {
                            const hasCount = Number(denomCounts[d]) > 0
                            return (
                              <label
                                key={d}
                                className="flex items-center justify-between gap-1 px-2 py-1.5 rounded-md border text-xs transition-colors"
                                style={{
                                  borderColor: hasCount ? 'var(--brand-accent)' : 'var(--border-subtle)',
                                  backgroundColor: hasCount ? 'var(--brand-accent-soft)' : 'var(--bg-subtle)',
                                }}
                              >
                                <span className="font-mono-num font-semibold text-[11px]">
                                  {d >= 1 ? `${currencySymbol}${d}` : `${Math.round(d * 100)}c`}
                                </span>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={denomCounts[d] || ''}
                                  onChange={(e) => handleDenomChange(d, e.target.value)}
                                  placeholder="0"
                                  className="w-7 text-right font-mono-num text-xs font-bold bg-transparent focus:outline-none"
                                />
                              </label>
                            )
                          })}
                        </div>
                      </div>

                      <div
                        className="flex items-center justify-between text-[11px] pt-2 border-t"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <span style={{ color: 'var(--text-muted)' }}>
                          Total contado:{' '}
                          <strong className="font-mono-num" style={{ color: 'var(--text-primary)' }}>
                            {formatCurrency(denomTotal, settings.currency)}
                          </strong>
                        </span>
                        {denomTotal > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setDenomCounts({})
                              setDeclaredCashInput('')
                              setConfirmDiff(false)
                            }}
                            className="text-red-700 hover:underline cursor-pointer font-medium"
                          >
                            Limpiar conteo
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {hasDeclared && (
                  <div
                    className={`px-3.5 py-2.5 rounded-lg border text-xs flex items-center justify-between font-mono-num ${
                      Math.abs(cashDiff) < 0.01
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : cashDiff < 0
                          ? 'bg-red-50 border-red-200 text-red-900'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 font-sans-ui font-semibold">
                      {Math.abs(cashDiff) < 0.01 ? (
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-700" />
                      ) : (
                        <Warning className="w-3.5 h-3.5" />
                      )}
                      {Math.abs(cashDiff) < 0.01
                        ? 'Cuadre exacto'
                        : cashDiff < 0
                          ? 'Faltante en caja'
                          : 'Sobrante en caja'}
                    </span>
                    <span className="font-bold">
                      {cashDiff > 0 ? '+' : ''}
                      {formatCurrency(cashDiff, settings.currency)}
                    </span>
                  </div>
                )}

                <FormField id="close-notes" label="Observación de cierre" optional>
                  {(a11y) => (
                    <TextareaInput
                      {...a11y}
                      rows={2}
                      value={closeNotes}
                      onChange={(e) => setCloseNotes(e.target.value)}
                      placeholder="Ej. Se dejó S/ 100 en sencillo para mañana"
                    />
                  )}
                </FormField>

                {confirmDiff ? (
                  <div className="p-3 rounded-lg border bg-amber-50 border-amber-200 space-y-2.5">
                    <p className="text-xs font-medium text-amber-950">
                      Hay una diferencia de{' '}
                      <strong className="font-mono-num">
                        {cashDiff > 0 ? '+' : ''}
                        {formatCurrency(cashDiff, settings.currency)}
                      </strong>
                      . ¿Seguro que deseas cerrar el turno así?
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="md"
                        fullWidth
                        onClick={() => setConfirmDiff(false)}
                      >
                        Corregir
                      </Button>
                      <Button type="submit" variant="danger" size="md" fullWidth>
                        Confirmar cierre
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button type="submit" variant="primary" size="lg" fullWidth>
                    Cerrar turno de caja
                  </Button>
                )}
              </form>
            )}
          </div>

          {closedSessions.length > 0 && (
            <div className="panel overflow-hidden">
              <div
                className="px-4 py-3 border-b text-xs font-semibold flex items-center justify-between"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <span>Cierres anteriores</span>
                <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Últimos {Math.min(4, closedSessions.length)}
                </span>
              </div>
              <div className="divide-y text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                {closedSessions.slice(0, 4).map((cs) => {
                  const diff = cs.difference
                  const hasDiff = typeof diff === 'number'
                  const exact = hasDiff && Math.abs(diff) < 0.01
                  return (
                    <div key={cs.id} className="px-4 py-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-mono-num text-xs font-semibold">
                          {cs.closedAt ? formatDateTime(cs.closedAt) : formatDateTime(cs.openedAt)}
                        </p>
                        <span className="font-mono-num font-bold">
                          {formatCurrency(cs.declaredCash || 0, settings.currency)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span style={{ color: 'var(--text-muted)' }}>
                          {typeof cs.totalSales === 'number'
                            ? `Ventas: ${formatCurrency(cs.totalSales, settings.currency)}`
                            : cs.notes || 'Turno cerrado'}
                        </span>
                        {hasDiff && (
                          <span
                            className={cn(
                              'font-mono-num font-semibold px-2 py-0.5 rounded-md',
                              exact
                                ? 'bg-emerald-50 text-emerald-800'
                                : diff < 0
                                  ? 'bg-red-50 text-red-800'
                                  : 'bg-amber-50 text-amber-800'
                            )}
                          >
                            {exact
                              ? 'Cuadre exacto'
                              : `${diff > 0 ? '+' : ''}${formatCurrency(diff, settings.currency)}`}
                          </span>
                        )}
                      </div>
                      {cs.notes && typeof cs.totalSales === 'number' && (
                        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          {cs.notes}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Petty Cash & Minor Expenses */}
        <div className="lg:col-span-7 panel overflow-hidden">
          <div
            className="px-5 py-4 border-b flex items-center justify-between gap-3"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <h2 className="font-heading text-base font-bold">Salidas y caja chica</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Empaques, movilidad, envíos u otros gastos del turno
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="font-mono-num text-xs font-bold px-2.5 py-1 rounded-md bg-red-50 text-red-800 border border-red-200/70 inline-block">
                Total: {formatCurrency(totalExpenses, settings.currency)}
              </span>
              {cashExpenses > 0 && cashExpenses !== totalExpenses && (
                <p className="text-[10px] font-mono-num mt-1" style={{ color: 'var(--text-muted)' }}>
                  En efectivo: {formatCurrency(cashExpenses, settings.currency)}
                </p>
              )}
            </div>
          </div>

          <div className="p-5 space-y-4">
            {/* Quick Expense Concept Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold mr-1" style={{ color: 'var(--text-muted)' }}>
                Frecuentes:
              </span>
              {QUICK_EXPENSE_CONCEPTS.map((concept) => {
                const isSelected = expDesc === concept
                return (
                  <button
                    key={concept}
                    type="button"
                    onClick={() => {
                      setExpDesc(concept)
                      if (expErrors.desc) setExpErrors((prev) => ({ ...prev, desc: undefined }))
                    }}
                    className="px-2.5 py-1 rounded-md border text-[11px] font-medium cursor-pointer transition-colors hover:bg-black/[0.03]"
                    style={{
                      backgroundColor: isSelected ? 'var(--brand-accent-soft)' : 'var(--bg-subtle)',
                      borderColor: isSelected
                        ? 'color-mix(in srgb, var(--brand-accent) 35%, transparent)'
                        : 'var(--border-subtle)',
                      color: isSelected ? 'var(--brand-accent-text)' : 'var(--text-secondary)',
                    }}
                  >
                    {concept}
                  </button>
                )
              })}
            </div>

            <form
              onSubmit={handleAddExpense}
              noValidate
              className="grid grid-cols-1 sm:grid-cols-[1fr_7.5rem_7.5rem_auto] gap-3 items-end"
            >
              <FormField
                id="exp-desc"
                label="Concepto"
                required
                error={expErrors.desc}
              >
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    compact
                    value={expDesc}
                    onChange={(e) => {
                      setExpDesc(e.target.value)
                      if (expErrors.desc) setExpErrors((prev) => ({ ...prev, desc: undefined }))
                    }}
                    placeholder="Ej. Bolsas de regalo, taxi..."
                  />
                )}
              </FormField>

              <FormField
                id="exp-amount"
                label="Monto"
                required
                error={expErrors.amount}
              >
                {(a11y) => (
                  <TextInput
                    {...a11y}
                    compact
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min="0.1"
                    value={expAmount}
                    onChange={(e) => {
                      setExpAmount(e.target.value)
                      if (expErrors.amount) setExpErrors((prev) => ({ ...prev, amount: undefined }))
                    }}
                    placeholder="0.00"
                    leftAddon={currencySymbol}
                    className="font-mono-num font-bold text-right"
                  />
                )}
              </FormField>

              <FormField id="exp-method" label="Medio">
                {(a11y) => (
                  <SelectInput
                    {...a11y}
                    compact
                    value={expMethod}
                    onChange={(e) => setExpMethod(e.target.value as SinglePaymentMethod)}
                  >
                    <option value="CASH">Efectivo</option>
                    <option value="YAPE">Yape</option>
                    <option value="PLIN">Plin</option>
                  </SelectInput>
                )}
              </FormField>

              <Button
                type="submit"
                variant="primary"
                size="sm"
                leftIcon={<Plus className="w-3.5 h-3.5" />}
              >
                Anotar
              </Button>
            </form>

            <DataTable<Expense>
              data={sessionExpenses}
              keyExtractor={(exp) => exp.id}
              compact
              embedded
              className="border rounded-[var(--radius-panel)]"
              emptyTitle="Sin salidas registradas"
              emptyDescription="No hay egresos registrados en este turno."
              pagination={{
                page: expPage,
                pageSize: 6,
                onPageChange: setExpPage,
                itemLabel: 'salidas',
              }}
              columns={[
                {
                  key: 'description',
                  header: 'Concepto',
                  cellClassName: 'font-medium',
                  render: (exp) => exp.description,
                },
                {
                  key: 'method',
                  header: 'Medio',
                  cellClassName: 'whitespace-nowrap',
                  render: (exp) => {
                    const badge = PAYMENT_CHANNELS[exp.paymentMethod]
                    return (
                      <span
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-md"
                        style={{ backgroundColor: badge.bgSoft, color: badge.color }}
                      >
                        <PaymentBrandIcon method={exp.paymentMethod} size="xs" />
                        <span>{badge.shortLabel}</span>
                      </span>
                    )
                  },
                },
                {
                  key: 'date',
                  header: 'Hora',
                  cellClassName: 'font-mono-num text-xs',
                  render: (exp) => (
                    <span style={{ color: 'var(--text-muted)' }}>
                      {formatDateTime(exp.createdAt)}
                    </span>
                  ),
                },
                {
                  key: 'amount',
                  header: 'Salida',
                  align: 'right',
                  cellClassName: 'font-mono-num font-bold text-red-700 whitespace-nowrap',
                  render: (exp) => `−${formatCurrency(exp.amount, settings.currency)}`,
                },
                ...(openSession
                  ? [
                      {
                        key: 'actions',
                        header: '',
                        align: 'right' as const,
                        render: (exp: Expense) =>
                          confirmDeleteExpId === exp.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => {
                                  deleteExpense(exp.id)
                                  setConfirmDeleteExpId(null)
                                  showToast('Salida eliminada', 'info')
                                }}
                              >
                                Borrar
                              </Button>
                              <Button variant="secondary" size="sm" onClick={() => setConfirmDeleteExpId(null)}>
                                No
                              </Button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteExpId(exp.id)}
                              aria-label={`Eliminar ${exp.description}`}
                              className="w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-control)] text-red-700 hover:bg-red-50 cursor-pointer touch-manipulation transition-colors"
                            >
                              <Trash className="w-3.5 h-3.5" />
                            </button>
                          ),
                      },
                    ]
                  : []),
              ]}
            />
          </div>
        </div>
      </div>

      {/* Printable Cash Summary Modal */}
      <Modal
        open={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        variant="receipt"
        maxWidthClass="max-w-sm"
        labelledBy="cash-summary-title"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-heading text-base font-bold uppercase tracking-tight">
                {settings.storeName}
              </p>
              <span
                className="font-mono-num text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded border"
                style={{
                  backgroundColor: openSession ? '#ecfdf5' : 'var(--bg-muted)',
                  color: openSession ? '#065f46' : 'var(--text-secondary)',
                  borderColor: openSession ? '#a7f3d0' : 'var(--border-subtle)',
                }}
              >
                {openSession ? 'Turno abierto' : 'Caja cerrada'}
              </span>
            </div>
            <p
              id="cash-summary-title"
              className="font-mono-num text-[11px] font-bold tracking-wider uppercase"
              style={{ color: 'var(--text-secondary)' }}
            >
              Resumen de arqueo de caja
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPrintModalOpen(false)}
            aria-label="Cerrar resumen"
            className="print:hidden w-8 h-8 flex items-center justify-center rounded-md hover:bg-black/5 cursor-pointer transition-colors"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Ticket Metadata */}
        <div
          className="px-3 py-2 rounded-md border font-mono-num text-[11px] space-y-1"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex justify-between gap-2">
            <span style={{ color: 'var(--text-muted)' }}>
              {openSession ? 'Apertura' : 'Emisión'}
            </span>
            <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
              {openSession
                ? formatDateTime(openSession.openedAt)
                : formatDateTime(new Date().toISOString())}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span style={{ color: 'var(--text-muted)' }}>Operaciones</span>
            <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
              {sessionSales.length} {sessionSales.length === 1 ? 'venta' : 'ventas'} ·{' '}
              {sessionExpenses.length} {sessionExpenses.length === 1 ? 'salida' : 'salidas'}
            </span>
          </div>
        </div>

        {/* Section 1: Sales by Channel */}
        <div
          className="py-3 border-y border-dashed space-y-2 font-mono-num text-xs"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          <p
            className="text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            Canales de cobro
          </p>
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                <PaymentBrandIcon method="CASH" size="xs" />
                <span>Efectivo (ventas)</span>
              </span>
              <span>{formatCurrency(cashSales, settings.currency)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                <PaymentBrandIcon method="YAPE" size="xs" />
                <span>Yape (neto)</span>
              </span>
              <span>{formatCurrency(yapeNet, settings.currency)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                <PaymentBrandIcon method="PLIN" size="xs" />
                <span>Plin (neto)</span>
              </span>
              <span>{formatCurrency(plinNet, settings.currency)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                <PaymentBrandIcon method="CARD" size="xs" />
                <span>Tarjeta / Transf.</span>
              </span>
              <span>{formatCurrency(cardTotal, settings.currency)}</span>
            </div>
          </div>
          <div
            className="flex justify-between pt-2 border-t font-bold"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <span>Ventas totales ({sessionSales.length})</span>
            <span>{formatCurrency(totalSalesAmount, settings.currency)}</span>
          </div>
        </div>

        {/* Section 2: Drawer Reconciliation */}
        <div className="space-y-2 font-mono-num text-xs">
          <p
            className="text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            Arqueo de gaveta
          </p>
          <div className="space-y-1.5">
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-secondary)' }}>Fondo inicial</span>
              <span>{formatCurrency(openingCash, settings.currency)}</span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-secondary)' }}>+ Ventas en efectivo</span>
              <span>{formatCurrency(cashSales, settings.currency)}</span>
            </div>
            <div className="flex justify-between text-red-700">
              <span>− Salidas en efectivo</span>
              <span>−{formatCurrency(cashExpenses, settings.currency)}</span>
            </div>
          </div>

          <div
            className="flex justify-between items-baseline font-bold text-sm px-3 py-2.5 rounded-md border mt-2"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <span className="text-xs uppercase tracking-wide">Efectivo esperado</span>
            <span>{formatCurrency(expectedCash, settings.currency)}</span>
          </div>

          {hasDeclared && (
            <div className="pt-1 space-y-1">
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-secondary)' }}>Efectivo contado</span>
                <span className="font-bold">
                  {formatCurrency(declaredNum, settings.currency)}
                </span>
              </div>
              <div
                className={cn(
                  'flex justify-between font-bold',
                  Math.abs(cashDiff) < 0.01
                    ? 'text-emerald-700'
                    : cashDiff < 0
                      ? 'text-red-700'
                      : 'text-amber-700'
                )}
              >
                <span>Diferencia</span>
                <span>
                  {cashDiff > 0 ? '+' : ''}
                  {formatCurrency(cashDiff, settings.currency)}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="print:hidden flex items-center gap-2 pt-2">
          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => setPrintModalOpen(false)}
          >
            Cerrar
          </Button>
          <Button
            variant="primary"
            size="md"
            fullWidth
            leftIcon={<Printer className="w-3.5 h-3.5" />}
            onClick={() => window.print()}
          >
            Imprimir
          </Button>
        </div>
      </Modal>
    </div>
  )
}
