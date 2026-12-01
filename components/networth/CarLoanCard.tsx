'use client'

import { useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowUpRight, CalendarClock, CarFront, PiggyBank, ShieldCheck, Sparkles, TrendingDown } from 'lucide-react'
import { useTheme } from '@/contexts/ThemeContext'
import { usePrivacy } from '@/contexts/PrivacyContext'
import { useCountUp } from '@/hooks/useCountUp'
import { useCarLoan } from '@/hooks/useCarLoan'
import { CAR, CarLoanData, PrepaymentPlan, simulatePrepayment } from '@/lib/carLoan'
import { PrepaymentPlanner } from './PrepaymentPlanner'
import { formatAxisINR, formatCompactINR, formatINR } from '@/lib/format'
import { TiltStage } from '@/components/motion/TiltStage'

const EASE = [0.22, 1, 0.36, 1] as const
const RUBY = '#be123c'

function formatDate(iso: string | null, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', opts) : '—'
}

function daysUntil(iso: string | null) {
  if (!iso) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((new Date(`${iso}T00:00:00`).getTime() - today.getTime()) / 86_400_000)
}

function monthsBetween(a: string | null, b: string | null) {
  if (!a || !b) return 0
  const [ay, am] = a.split('-').map(Number)
  const [by, bm] = b.split('-').map(Number)
  return (by - ay) * 12 + (bm - am)
}

export function CarLoanCard({ variant = 'full', onOpen }: { variant?: 'full' | 'compact'; onOpen?: () => void }) {
  const state = useCarLoan()

  if (state.status === 'loading') {
    return <div className={`nw-card animate-pulse ${variant === 'compact' ? 'h-full min-h-[220px]' : 'h-[420px]'}`} />
  }
  if (state.status !== 'ready') return null

  return variant === 'compact' ? <CompactCard data={state.data} onOpen={onOpen} /> : <FullCard data={state.data} />
}

/* ------------------------------------------------------------------ */
/* Showroom stage: ruby glow, floor shadow, reflection, drive-in       */
/* ------------------------------------------------------------------ */

function CarStage({ height = 'h-56 sm:h-64', delay = 0 }: { height?: string; delay?: number }) {
  const reduce = useReducedMotion()
  return (
    <TiltStage className={`relative ${height}`} maxTilt={9} glare={false}>
      <div className="absolute inset-0 overflow-hidden rounded-2xl bg-[radial-gradient(120%_90%_at_50%_85%,rgba(225,29,72,0.16),transparent_60%),linear-gradient(180deg,#fff7f8,#ffffff)] dark:bg-[radial-gradient(120%_90%_at_50%_85%,rgba(190,18,60,0.38),transparent_62%),linear-gradient(180deg,#1a0d12,#12151c)]">
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-[linear-gradient(to_top,rgba(15,23,42,0.05),transparent)] dark:bg-[linear-gradient(to_top,rgba(0,0,0,0.45),transparent)]" />
        <div className="absolute inset-0 opacity-[0.35] dark:opacity-[0.25] [background-image:linear-gradient(rgba(148,163,184,0.18)_1px,transparent_1px)] [background-size:100%_22px] [mask-image:linear-gradient(to_top,black,transparent_45%)]" />
      </div>

      <div className="absolute inset-x-[16%] bottom-[13%] h-5 rounded-[100%] bg-black/30 dark:bg-black/70 blur-xl" style={{ transform: 'translateZ(10px)' }} />

      <motion.div
        className="absolute inset-x-[4%] bottom-[10%] top-[6%]"
        style={{ transform: 'translateZ(60px)' }}
        initial={reduce ? false : { x: 90, opacity: 0, filter: 'blur(8px)' }}
        animate={{ x: 0, opacity: 1, filter: 'blur(0px)' }}
        transition={{ duration: 1.1, ease: EASE, delay }}
      >
        <img src={CAR.image} alt={`${CAR.name} in ${CAR.color}`} className="relative h-full w-full object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,0.35)]" draggable={false} />
      </motion.div>
    </TiltStage>
  )
}

/* ------------------------------------------------------------------ */
/* Payoff ring                                                         */
/* ------------------------------------------------------------------ */

function PayoffRing({ percent, size = 132, children }: { percent: number; size?: number; children: React.ReactNode }) {
  const reduce = useReducedMotion()
  const stroke = 10
  const r = (size - stroke) / 2
  const pct = Math.max(0, Math.min(100, percent)) / 100
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="rubyRing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fb7185" />
            <stop offset="100%" stopColor="#9f1239" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-slate-200 dark:stroke-white/10" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="url(#rubyRing)"
          strokeWidth={stroke}
          strokeLinecap="round"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: Math.max(pct, 0.005) }}
          transition={{ duration: 1.4, ease: EASE, delay: 0.4 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Full card (Net Worth page)                                          */
/* ------------------------------------------------------------------ */

function FullCard({ data }: { data: CarLoanData }) {
  const { mask, hidden } = usePrivacy()
  const { theme } = useTheme()
  const { loan, vehicle, summary } = data
  const outstanding = useCountUp(summary.outstanding, 1200)
  const days = daysUntil(summary.nextEmiDate)
  const monthsEarly = monthsBetween(summary.closesOn, summary.originalCloseDate)
  const money = (v: number, compact = true) => mask(compact ? formatCompactINR(v) : formatINR(v))

  const [plan, setPlan] = useState<PrepaymentPlan>(() => {
    const todayIso = new Date().toISOString().slice(0, 10)
    const next = data.schedule.find(s => s.opening > 0 && s.date >= todayIso) ?? data.schedule[0]
    return { amount: 0, startN: next?.n ?? 1, repeatYearly: false }
  })
  const simulation = useMemo(() => simulatePrepayment(data.schedule, plan), [data.schedule, plan])
  const showPlan = plan.amount > 0 && !!simulation

  const chart = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10)
    let todayLabel: string | null = null
    const planByDate = new Map(showPlan ? simulation!.balances.map(b => [b.date, b.opening]) : [])
    const points = data.schedule.map(s => {
      const label = formatDate(s.date, { month: 'short', year: '2-digit' })
      if (s.date <= todayIso) todayLabel = label
      const planned = planByDate.get(s.date) ?? (showPlan && s.n >= plan.startN ? 0 : undefined)
      return {
        label,
        actual: s.opening > 0 ? s.opening : null,
        baseline: s.noPrepayOpening > 0 ? s.noPrepayOpening : null,
        plan: showPlan ? (s.n < plan.startN ? (s.opening > 0 ? s.opening : null) : planned || null) : null,
      }
    })
    return { points, todayLabel }
  }, [data.schedule, showPlan, simulation, plan.startN])

  const stats = [
    {
      icon: CalendarClock,
      label: 'Loan-free by',
      value: formatDate(summary.closesOn, { month: 'short', year: 'numeric' }),
      hint: monthsEarly > 0 ? `${monthsEarly} months early` : `${summary.emisRemaining} EMIs to go`,
      good: monthsEarly > 0,
    },
    {
      icon: Sparkles,
      label: 'Interest saved',
      value: money(summary.interestSaved),
      hint: summary.totalPrepaid > 0 ? `${money(summary.totalPrepaid)} prepaid` : 'Prepay to start saving',
      good: summary.interestSaved > 0,
    },
    {
      icon: TrendingDown,
      label: 'Interest paid',
      value: money(summary.interestPaid),
      hint: `of ${money(summary.totalInterest)} total`,
    },
    {
      icon: ShieldCheck,
      label: 'You own',
      value: money(summary.equity),
      hint: `Car worth ${money(vehicle.valueToday)}`,
      good: summary.equity > 0,
    },
  ]

  return (
    <section className="nw-card overflow-hidden" aria-label="Car loan">
      <div className="grid grid-cols-1 lg:grid-cols-5">
        {/* Stage */}
        <div className="lg:col-span-3 p-3 sm:p-4">
          <CarStage height="h-60 sm:h-72 lg:h-[19rem]" />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <h2 className="text-lg font-semibold nw-text-primary tracking-tight">{CAR.name}</h2>
              <p className="text-xs nw-text-muted">{CAR.variant}</p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border nw-hairline px-3 py-1 text-xs font-medium nw-text-secondary">
              <span className="h-3 w-3 rounded-full ring-1 ring-white/20 bg-[radial-gradient(circle_at_30%_30%,#7f1d2d,#2d0406)]" />
              {CAR.color}
            </span>
          </div>
        </div>

        {/* Numbers */}
        <div className="lg:col-span-2 border-t lg:border-t-0 lg:border-l nw-hairline p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid place-items-center h-9 w-9 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <CarFront className="h-[18px] w-[18px]" />
              </span>
              <div>
                <p className="text-sm font-semibold nw-text-primary">Car Loan</p>
                <p className="text-xs nw-text-muted">
                  {CAR.lender} · {(loan.rate * 100).toFixed(2)}% floating
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-5">
            <PayoffRing percent={summary.paidPercent}>
              <div>
                <p className="tabnums text-2xl font-bold nw-text-primary">{summary.paidPercent.toFixed(summary.paidPercent < 10 ? 1 : 0)}%</p>
                <p className="text-[11px] nw-text-muted">paid off</p>
              </div>
            </PayoffRing>
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider nw-text-secondary">Still owed</p>
              <p className="tabnums text-3xl font-bold tracking-tight nw-text-primary">{hidden ? mask('') : formatINR(Math.round(outstanding))}</p>
              <p className="mt-1 text-xs nw-text-muted">
                {money(summary.principalPaid)} repaid of {money(loan.amount)}
              </p>
            </div>
          </div>

          {/* Next EMI */}
          <div className="nw-inset flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="text-xs nw-text-muted">Next EMI</p>
              <p className="text-sm font-semibold nw-text-primary">{formatDate(summary.nextEmiDate)}</p>
            </div>
            <div className="text-right">
              <p className="tabnums text-sm font-semibold nw-text-primary">{money(loan.emi, false)}</p>
              {days !== null && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {days <= 0 ? 'Due today' : days === 1 ? 'Tomorrow' : `in ${days} days`}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {stats.map(s => (
              <div key={s.label} className="nw-inset px-3.5 py-3">
                <p className="flex items-center gap-1.5 text-xs nw-text-muted">
                  <s.icon className="h-3.5 w-3.5" />
                  {s.label}
                </p>
                <p className="tabnums mt-1 text-base font-semibold nw-text-primary">{s.value}</p>
                <p className={`mt-0.5 text-[11px] ${s.good ? 'nw-gain' : 'nw-text-muted'}`}>{s.hint}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <PrepaymentPlanner data={data} plan={plan} onPlanChange={setPlan} result={simulation} />

      {/* Balance runway */}
      <div className="border-t nw-hairline px-5 sm:px-6 pt-4 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <p className="text-sm font-semibold nw-text-primary">Loan balance runway</p>
          <div className="flex items-center gap-4 text-xs nw-text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: RUBY }} /> Your plan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full border-t border-dashed border-slate-400" /> Without prepayment
            </span>
            {showPlan && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 rounded-full bg-amber-400" /> With this prepayment
              </span>
            )}
          </div>
        </div>
        <div className="h-40">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chart.points} margin={{ top: 6, right: 6, left: -14, bottom: 0 }}>
              <defs>
                <linearGradient id="carArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={RUBY} stopOpacity={theme === 'dark' ? 0.35 : 0.2} />
                  <stop offset="100%" stopColor={RUBY} stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} interval={11} />
              <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={v => (hidden ? '•••' : formatAxisINR(v))} axisLine={false} tickLine={false} width={48} />
              <Tooltip content={<RunwayTooltip hidden={hidden} dark={theme === 'dark'} />} cursor={{ stroke: RUBY, strokeOpacity: 0.25 }} />
              <Area type="monotone" dataKey="baseline" stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={1.25} fill="transparent" dot={false} isAnimationActive={false} connectNulls />
              <Area type="monotone" dataKey="actual" stroke={RUBY} strokeWidth={2} fill="url(#carArea)" dot={false} animationDuration={1200} />
              {showPlan && <Area type="monotone" dataKey="plan" stroke="#f59e0b" strokeWidth={2} fill="transparent" dot={false} animationDuration={400} connectNulls={false} />}
              {chart.todayLabel && <ReferenceLine x={chart.todayLabel} stroke={RUBY} strokeOpacity={0.5} strokeDasharray="2 3" label={{ value: 'Today', position: 'insideTopRight', fill: '#94a3b8', fontSize: 10 }} />}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  )
}

function RunwayTooltip({ active, payload, label, hidden, dark }: any) {
  if (!active || !payload?.length) return null
  const actual = payload.find((p: any) => p.dataKey === 'actual')?.value
  const baseline = payload.find((p: any) => p.dataKey === 'baseline')?.value
  const planned = payload.find((p: any) => p.dataKey === 'plan')?.value
  return (
    <div
      className="rounded-xl px-3 py-2 text-xs shadow-lg"
      style={{ background: dark ? '#1e2430' : '#fff', border: `1px solid ${dark ? 'rgba(148,163,184,0.15)' : 'rgba(15,23,42,0.1)'}` }}
    >
      <p className="mb-1 nw-text-muted">{label}</p>
      <p className="tabnums font-semibold nw-text-primary">{hidden ? '••••••' : formatINR(actual ?? 0)} owed</p>
      {typeof baseline === 'number' && baseline !== actual && (
        <p className="tabnums nw-text-muted">{hidden ? '••••' : formatINR(baseline)} without prepaying</p>
      )}
      {typeof planned === 'number' && planned !== actual && (
        <p className="tabnums text-amber-500">{hidden ? '••••' : formatINR(planned)} with this prepayment</p>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Compact card (Home overview)                                        */
/* ------------------------------------------------------------------ */

function CompactCard({ data, onOpen }: { data: CarLoanData; onOpen?: () => void }) {
  const { mask } = usePrivacy()
  const { loan, summary } = data
  const days = daysUntil(summary.nextEmiDate)
  return (
    <button type="button" onClick={onOpen} className="group nw-card nw-spotlight relative h-full w-full overflow-hidden p-4 text-left">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-2 text-sm font-semibold nw-text-primary">
          <span className="grid place-items-center h-8 w-8 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <CarFront className="h-4 w-4" />
          </span>
          Car Loan
        </span>
        <ArrowUpRight className="h-4 w-4 nw-text-muted transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </div>
      <div className="-mx-2 mt-1">
        <CarStage height="h-36" delay={0.3} />
      </div>
      <div className="mt-2 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs nw-text-muted">Still owed</p>
          <p className="tabnums text-xl font-bold nw-text-primary">{mask(formatCompactINR(summary.outstanding))}</p>
        </div>
        <div className="text-right">
          <p className="text-xs nw-text-muted">Next EMI · {mask(formatCompactINR(loan.emi))}</p>
          <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
            {days === null ? '—' : days <= 0 ? 'Due today' : `in ${days} days`}
          </p>
        </div>
      </div>
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-rose-400 to-rose-700"
          initial={{ width: 0 }}
          animate={{ width: `${Math.max(1, summary.paidPercent)}%` }}
          transition={{ duration: 1.2, ease: EASE, delay: 0.5 }}
        />
      </div>
      <p className="mt-1.5 flex items-center gap-1 text-[11px] nw-text-muted">
        <PiggyBank className="h-3 w-3" />
        {summary.paidPercent.toFixed(1)}% paid · loan-free by {formatDate(summary.closesOn, { month: 'short', year: 'numeric' })}
      </p>
    </button>
  )
}
