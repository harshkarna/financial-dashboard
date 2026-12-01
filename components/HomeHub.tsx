'use client'

import { useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion, type Variants } from 'framer-motion'
import { Session } from 'next-auth'
import {
  Wallet,
  TrendingUp,
  PiggyBank,
  CandlestickChart,
  GraduationCap,
  LineChart,
  ArrowUpRight,
  ArrowDownRight,
  Eye,
  EyeOff,
  Landmark,
  Banknote,
  Flame,
  Target,
  Command,
} from 'lucide-react'
import type { DashboardId } from './DashboardSelector'
import { CosmicBackground } from './motion/CosmicBackground'
import { NumberRoll } from './motion/NumberRoll'
import { Sparkline } from './motion/Sparkline'
import { CarLoanCard } from './networth/CarLoanCard'
import { PrivacyProvider, usePrivacy } from '@/contexts/PrivacyContext'
import { ComparisonResponse, nextMilestone, currentMilestone, milestoneEtas, toHistory } from '@/lib/netWorth'
import { formatCompactINR, formatINR, formatSignedCompactINR, formatSignedPercent } from '@/lib/format'

const EASE = [0.22, 1, 0.36, 1] as const

type Section = {
  id: Exclude<DashboardId, 'home'>
  label: string
  desc: string
  icon: typeof Wallet
  chip: string
}

const sections: Section[] = [
  { id: 'networth', label: 'Net Worth', desc: 'Assets, liabilities & wealth over time', icon: Wallet, chip: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10' },
  { id: 'earnings', label: 'Earnings', desc: 'Salary, bonuses & take-home trends', icon: TrendingUp, chip: 'text-sky-600 dark:text-sky-400 bg-sky-500/10' },
  { id: 'budget', label: 'Budget', desc: 'Spending, categories & savings rate', icon: PiggyBank, chip: 'text-violet-600 dark:text-violet-400 bg-violet-500/10' },
  { id: 'investments', label: 'Investments', desc: 'Live holdings & portfolio performance', icon: CandlestickChart, chip: 'text-amber-600 dark:text-amber-400 bg-amber-500/10' },
  { id: 'other-income', label: 'Other Income', desc: 'Courses, royalties, side income & tax', icon: GraduationCap, chip: 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10' },
  { id: 'forecast', label: 'Forecast', desc: 'Project future net worth by scenario', icon: LineChart, chip: 'text-rose-600 dark:text-rose-400 bg-rose-500/10' },
]

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

export function HomeHub(props: { session: Session; onNavigate: (id: DashboardId) => void }) {
  return (
    <PrivacyProvider>
      <HomeHubInner {...props} />
    </PrivacyProvider>
  )
}

function HomeHubInner({ session, onNavigate }: { session: Session; onNavigate: (id: DashboardId) => void }) {
  const reduce = useReducedMotion()
  const { hidden, toggle } = usePrivacy()
  const first = session.user?.name?.split(' ')[0] || 'there'
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })

  const [payload, setPayload] = useState<ComparisonResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetch('/api/comparison')
      .then(res => (res.ok ? res.json() : null))
      .then(data => !cancelled && setPayload(data?.months?.length ? data : null))
      .catch(() => !cancelled && setPayload(null))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [])

  const container: Variants = {
    hidden: {},
    show: { transition: { staggerChildren: reduce ? 0 : 0.06, delayChildren: reduce ? 0 : 0.1 } },
  }
  const item: Variants = {
    hidden: { opacity: 0, y: 18, scale: 0.98 },
    show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.6, ease: EASE } },
  }

  return (
    <div className="relative isolate min-h-[calc(100vh-4rem)] overflow-hidden">
      <CosmicBackground />
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10">
        {/* Greeting */}
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="mb-6 md:mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        >
          <div>
            <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">{today}</p>
            <h1 className="mt-1.5 text-3xl md:text-[2.75rem] font-semibold tracking-[-0.03em] nw-text-primary">
              {greeting()}, {first}.
            </h1>
            <p className="mt-2 text-sm md:text-base nw-text-secondary">Here&apos;s where your money stands today.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('open-command-palette'))}
              className="hidden md:inline-flex items-center gap-2 rounded-xl border nw-hairline bg-white/60 dark:bg-white/[0.03] backdrop-blur px-3 py-2 text-sm nw-text-secondary transition-colors"
            >
              <Command className="h-3.5 w-3.5" />
              Quick jump
              <kbd className="ml-1 rounded-md border nw-hairline px-1.5 py-0.5 text-[10px] font-medium">⌘K</kbd>
            </button>
            <button
              type="button"
              onClick={toggle}
              aria-pressed={hidden}
              className="inline-flex items-center gap-2 rounded-xl border nw-hairline bg-white/60 dark:bg-white/[0.03] backdrop-blur px-3 py-2 text-sm nw-text-secondary transition-colors"
            >
              {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {hidden ? 'Show amounts' : 'Hide amounts'}
            </button>
          </div>
        </motion.div>

        <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-1 md:grid-cols-6 lg:grid-cols-12 gap-4">
          <motion.div variants={item} className="md:col-span-6 lg:col-span-8">
            <NetWorthTile payload={payload} loading={loading} onOpen={() => onNavigate('networth')} />
          </motion.div>
          <motion.div variants={item} className="md:col-span-6 lg:col-span-4">
            <CarLoanCard variant="compact" onOpen={() => onNavigate('networth')} />
          </motion.div>

          <StatTiles payload={payload} loading={loading} itemVariants={item} />

          {sections.map(s => (
            <motion.button
              key={s.id}
              variants={item}
              onClick={() => onNavigate(s.id)}
              whileTap={reduce ? undefined : { scale: 0.98 }}
              className="group nw-card nw-spotlight md:col-span-3 lg:col-span-4 flex items-center gap-4 p-4 text-left transition-transform duration-300 hover:-translate-y-0.5"
            >
              <span className={`grid place-items-center h-11 w-11 shrink-0 rounded-xl ${s.chip} transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6`}>
                <s.icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold nw-text-primary">{s.label}</span>
                <span className="block text-sm nw-text-secondary truncate">{s.desc}</span>
              </span>
              <ArrowUpRight className="h-4 w-4 shrink-0 nw-text-muted transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-indigo-500" />
            </motion.button>
          ))}
        </motion.div>
      </div>
    </div>
  )
}

function NetWorthTile({ payload, loading, onOpen }: { payload: ComparisonResponse | null; loading: boolean; onOpen: () => void }) {
  const { hidden, mask } = usePrivacy()
  const history = useMemo(() => (payload ? toHistory(payload.months) : []), [payload])
  const eta = useMemo(() => milestoneEtas(history, 1)[0], [history])
  const latest = payload?.months[0]
  const mom = payload?.comparisons.mom
  const spark = history.slice(-12).map(h => h.netWorth)

  if (loading) return <div className="nw-card h-full min-h-[300px] animate-pulse" />

  if (!latest) {
    return (
      <button onClick={onOpen} className="nw-card nw-spotlight h-full min-h-[300px] w-full p-6 text-left">
        <p className="text-xs font-medium uppercase tracking-wider nw-text-secondary">Net worth</p>
        <p className="mt-3 nw-text-secondary">Open Net Worth to load your latest numbers.</p>
      </button>
    )
  }

  const netWorth = latest.netWorth
  const up = (mom?.netWorth.change ?? 0) >= 0
  const next = nextMilestone(netWorth)
  const prevValue = currentMilestone(netWorth)?.value ?? 0
  const progress = next ? ((netWorth - prevValue) / (next.value - prevValue)) * 100 : 100
  const twelveMonth = history.length > 1 ? history[history.length - 1].netWorth - history[Math.max(0, history.length - 13)].netWorth : null

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group nw-card nw-spotlight relative flex h-full min-h-[300px] w-full flex-col overflow-hidden text-left"
    >
      <div className="pointer-events-none absolute -top-24 -right-16 h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl transition-opacity duration-500 group-hover:opacity-80" />
      <div className="relative p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium uppercase tracking-wider nw-text-secondary">Net worth · {latest.month}</p>
          <ArrowUpRight className="h-4 w-4 nw-text-muted transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </div>
        <div className="mt-2 text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-[-0.04em] nw-text-primary">
          {hidden ? <span className="tabnums">{mask('')}</span> : <NumberRoll value={formatINR(netWorth)} delay={0.15} />}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          {mom && (
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${up ? 'bg-emerald-500/10 nw-gain' : 'bg-red-500/10 nw-loss'}`}>
              {up ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
              {mask(formatSignedCompactINR(mom.netWorth.change))}
              <span className="opacity-60">·</span>
              {formatSignedPercent(mom.netWorth.percent)}
            </span>
          )}
          {mom && <span className="nw-text-secondary">vs {mom.fromMonth}</span>}
          {twelveMonth !== null && (
            <span className="nw-text-muted">
              · {mask(formatSignedCompactINR(twelveMonth))} in 12 months
            </span>
          )}
        </div>
        {next && (
          <div className="mt-4 max-w-sm">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 nw-text-secondary">
                <Target className="h-3.5 w-3.5 text-indigo-500" /> Next milestone · {next.label}
                {eta && eta.milestone.value === next.value && <span className="nw-text-muted">· ETA ~{eta.etaMonth}</span>}
              </span>
              <span className="tabnums font-semibold text-indigo-600 dark:text-indigo-400">{Math.round(progress)}%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-violet-500"
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(0, Math.min(progress, 100))}%` }}
                transition={{ duration: 1.2, ease: EASE, delay: 0.6 }}
              />
            </div>
          </div>
        )}
      </div>
      <div className="relative mt-auto">
        <Sparkline values={spark} height={110} />
      </div>
    </button>
  )
}

function StatTiles({ payload, loading, itemVariants }: { payload: ComparisonResponse | null; loading: boolean; itemVariants: Variants }) {
  const { mask } = usePrivacy()
  const latest = payload?.months[0]
  const mom = payload?.comparisons.mom

  const tiles = useMemo(() => {
    if (!latest) return []
    const byType = latest.assetsByType
    const change = (type: string) => mom?.byType[type]?.change ?? null
    const top = mom?.topChanges[0]
    return [
      { label: 'Investments', icon: CandlestickChart, value: byType['Investment'] ?? 0, delta: change('Investment'), tint: 'text-amber-600 dark:text-amber-400 bg-amber-500/10' },
      { label: 'Cash & deposits', icon: Banknote, value: byType['Liquid Asset'] ?? 0, delta: change('Liquid Asset'), tint: 'text-sky-600 dark:text-sky-400 bg-sky-500/10' },
      { label: 'Liabilities', icon: Landmark, value: latest.totalLiabilities, delta: mom?.liabilities.change ?? null, invert: true, tint: 'text-rose-600 dark:text-rose-400 bg-rose-500/10' },
      top
        ? { label: 'Top mover', icon: Flame, value: top.change, delta: null, caption: top.item.trim(), signed: true, tint: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10' }
        : null,
    ].filter(Boolean) as {
      label: string
      icon: typeof Wallet
      value: number
      delta: number | null
      invert?: boolean
      caption?: string
      signed?: boolean
      tint: string
    }[]
  }, [latest, mom])

  if (loading) {
    return (
      <>
        {[0, 1, 2, 3].map(i => (
          <motion.div key={i} variants={itemVariants} className="nw-card h-[108px] animate-pulse md:col-span-3" />
        ))}
      </>
    )
  }

  return (
    <>
      {tiles.map(t => {
        const good = t.delta === null ? null : t.invert ? t.delta <= 0 : t.delta >= 0
        return (
          <motion.div key={t.label} variants={itemVariants} className="nw-card nw-spotlight md:col-span-3 p-4">
            <div className="flex items-center gap-2 text-xs nw-text-secondary">
              <span className={`grid place-items-center h-7 w-7 rounded-lg ${t.tint}`}>
                <t.icon className="h-3.5 w-3.5" />
              </span>
              {t.label}
            </div>
            <p className={`tabnums mt-2.5 text-xl font-semibold tracking-tight ${t.signed ? (t.value >= 0 ? 'nw-gain' : 'nw-loss') : 'nw-text-primary'}`}>
              {mask(t.signed ? formatSignedCompactINR(t.value) : formatCompactINR(t.value))}
            </p>
            <p className="mt-0.5 text-xs nw-text-muted truncate">
              {t.caption ??
                (t.delta === null ? 'this month' : (
                  <span className={good ? 'nw-gain' : 'nw-loss'}>{mask(formatSignedCompactINR(t.delta))} this month</span>
                ))}
            </p>
          </motion.div>
        )
      })}
    </>
  )
}
