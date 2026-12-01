'use client'

import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Calculator, CalendarCheck, Scale, Sparkles, Repeat } from 'lucide-react'
import { usePrivacy } from '@/contexts/PrivacyContext'
import { CarLoanData, PrepaymentPlan, PrepaymentResult, comparePrepayVsInvest } from '@/lib/carLoan'
import { RETURN_TABLES } from '@/lib/forecast/scenarios'
import { formatCompactINR, formatINR } from '@/lib/format'

const CHIPS = [100_000, 200_000, 500_000, 1_000_000]
const RETURN_PRESETS = [
  { id: 'conservative', label: 'Conservative', rate: RETURN_TABLES.conservative.mutualFunds / 100 },
  { id: 'base', label: 'Base', rate: RETURN_TABLES.base.mutualFunds / 100 },
  { id: 'aggressive', label: 'Aggressive', rate: RETURN_TABLES.aggressive.mutualFunds / 100 },
] as const

function formatMonth(iso: string | null) {
  return iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : '—'
}

export function PrepaymentPlanner({
  data,
  plan,
  onPlanChange,
  result,
}: {
  data: CarLoanData
  plan: PrepaymentPlan
  onPlanChange: (plan: PrepaymentPlan) => void
  result: PrepaymentResult | null
}) {
  const { mask } = usePrivacy()
  const [preset, setPreset] = useState<(typeof RETURN_PRESETS)[number]['id']>('base')

  const today = new Date().toISOString().slice(0, 10)
  const upcoming = useMemo(
    () => data.schedule.filter(s => s.opening > 0 && s.date >= today).slice(0, 12),
    [data.schedule, today],
  )
  const startRow = data.schedule.find(s => s.n === plan.startN)
  const maxAmount = Math.max(100_000, Math.ceil((startRow?.opening ?? data.summary.outstanding) / 50_000) * 50_000)

  const versus = useMemo(() => {
    if (plan.amount <= 0 || !startRow) return null
    const closes = data.summary.closesOn ?? startRow.date
    const [sy, sm] = startRow.date.split('-').map(Number)
    const [cy, cm] = closes.split('-').map(Number)
    const months = Math.max(1, (cy - sy) * 12 + (cm - sm))
    const rate = RETURN_PRESETS.find(p => p.id === preset)!.rate
    return { ...comparePrepayVsInvest(plan.amount, data.loan.rate, rate, months), rate, months }
  }, [plan.amount, startRow, data.summary.closesOn, data.loan.rate, preset])

  const set = (patch: Partial<PrepaymentPlan>) => onPlanChange({ ...plan, ...patch })

  return (
    <div className="border-t nw-hairline px-5 sm:px-6 py-5">
      <div className="flex items-center gap-2.5 mb-4">
        <span className="grid place-items-center h-8 w-8 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
          <Calculator className="h-4 w-4" />
        </span>
        <div>
          <p className="text-sm font-semibold nw-text-primary">Prepayment planner</p>
          <p className="text-xs nw-text-muted">Try a lump sum — EMI stays the same, the loan ends sooner</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Controls */}
        <div className="space-y-4">
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="prepay-amount" className="text-xs font-medium nw-text-secondary">
                Prepay amount
              </label>
              <span className="tabnums text-lg font-semibold nw-text-primary">{mask(formatINR(plan.amount))}</span>
            </div>
            <input
              id="prepay-amount"
              type="range"
              min={0}
              max={maxAmount}
              step={25_000}
              value={Math.min(plan.amount, maxAmount)}
              onChange={e => set({ amount: Number(e.target.value) })}
              className="mt-2 w-full accent-rose-600"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {CHIPS.filter(c => c <= maxAmount).map(c => (
                <button
                  key={c}
                  type="button"
                  data-active={plan.amount === c}
                  onClick={() => set({ amount: c })}
                  className="nw-control border nw-hairline px-2.5 py-1 text-xs"
                >
                  {formatCompactINR(c)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium nw-text-secondary">Pay with EMI of</span>
              <select
                value={plan.startN}
                onChange={e => set({ startN: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-lg border nw-hairline bg-transparent px-2.5 py-2 text-sm nw-text-primary"
              >
                {upcoming.map(s => (
                  <option key={s.n} value={s.n} className="text-slate-900">
                    {formatMonth(s.date)}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => set({ repeatYearly: !plan.repeatYearly })}
              aria-pressed={plan.repeatYearly}
              className={`mt-[1.375rem] inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${
                plan.repeatYearly
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  : 'nw-hairline nw-text-secondary'
              }`}
            >
              <Repeat className="h-4 w-4" />
              Repeat yearly
            </button>
          </div>

          {startRow && plan.amount > 0 && (
            <p className="text-xs nw-text-muted">
              To lock it in, type {mask(formatINR(plan.amount))} in the <span className="nw-text-secondary">Prepayment</span> column of
              the Car Loan tab on the {formatMonth(startRow.date)} row{plan.repeatYearly ? ' (and every 12th row after)' : ''}.
            </p>
          )}
        </div>

        {/* Results */}
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2.5">
            <Result
              icon={CalendarCheck}
              label="Loan-free by"
              value={formatMonth(result?.closesOn ?? data.summary.closesOn)}
              hint={result && result.monthsSaved > 0 ? `${result.monthsSaved} months sooner` : 'no change'}
              good={!!result && result.monthsSaved > 0}
            />
            <Result
              icon={Sparkles}
              label="Interest saved"
              value={mask(formatCompactINR(result?.interestSaved ?? 0))}
              hint={result ? `${mask(formatCompactINR(result.totalInterest))} total interest` : ''}
              good={!!result && result.interestSaved > 0}
            />
            <Result
              icon={Repeat}
              label="EMIs removed"
              value={String(result?.monthsSaved ?? 0)}
              hint={`${mask(formatCompactINR((result?.monthsSaved ?? 0) * data.loan.emi))} of EMIs`}
              good={!!result && result.monthsSaved > 0}
            />
          </div>

          {/* Prepay vs invest */}
          <div className="nw-inset p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium nw-text-secondary">
                <Scale className="h-3.5 w-3.5" /> Prepay or invest instead?
              </p>
              <div className="flex gap-0.5 rounded-lg bg-slate-100 dark:bg-white/5 p-0.5" role="tablist" aria-label="Expected investment return">
                {RETURN_PRESETS.map(p => (
                  <button
                    key={p.id}
                    role="tab"
                    aria-selected={preset === p.id}
                    data-active={preset === p.id}
                    onClick={() => setPreset(p.id)}
                    className="nw-control px-2 py-0.5 text-[11px]"
                  >
                    {p.label} {Math.round(p.rate * 100)}%
                  </button>
                ))}
              </div>
            </div>

            {versus ? (
              <>
                <div className="mt-3 space-y-2">
                  <Bar label={`Prepay · guaranteed ${(data.loan.rate * 100).toFixed(1)}%`} value={versus.prepayValue} max={Math.max(versus.prepayValue, versus.investValue)} color="bg-rose-500" mask={mask} />
                  <Bar
                    label={`Invest · ~${(versus.investPostTaxRate * 100).toFixed(1)}% after LTCG`}
                    value={versus.investValue}
                    max={Math.max(versus.prepayValue, versus.investValue)}
                    color="bg-indigo-500"
                    mask={mask}
                  />
                </div>
                <p className="mt-2.5 text-xs leading-relaxed nw-text-secondary">
                  {versus.winner === 'prepay' ? (
                    <>
                      <span className="font-semibold nw-gain">Prepaying wins</span> by ~{mask(formatCompactINR(versus.difference))} over{' '}
                      {versus.years.toFixed(1)} years — and it&apos;s risk-free.
                    </>
                  ) : (
                    <>
                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">Investing is expected to win</span> by ~
                      {mask(formatCompactINR(versus.difference))} over {versus.years.toFixed(1)} years, if markets deliver{' '}
                      {Math.round(versus.rate * 100)}% a year. Prepaying is the guaranteed option.
                    </>
                  )}
                </p>
              </>
            ) : (
              <p className="mt-2 text-xs nw-text-muted">Pick an amount to compare.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function Result({ icon: Icon, label, value, hint, good }: { icon: typeof Sparkles; label: string; value: string; hint: string; good?: boolean }) {
  return (
    <div className="nw-inset px-3 py-2.5">
      <p className="flex items-center gap-1 text-[11px] nw-text-muted">
        <Icon className="h-3 w-3" />
        {label}
      </p>
      <motion.p key={value} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="tabnums mt-1 text-sm sm:text-base font-semibold nw-text-primary">
        {value}
      </motion.p>
      <p className={`mt-0.5 text-[11px] truncate ${good ? 'nw-gain' : 'nw-text-muted'}`}>{hint}</p>
    </div>
  )
}

function Bar({ label, value, max, color, mask }: { label: string; value: number; max: number; color: string; mask: (s: string) => string }) {
  return (
    <div>
      <div className="flex items-center justify-between text-[11px]">
        <span className="nw-text-secondary">{label}</span>
        <span className="tabnums font-semibold nw-text-primary">{mask(formatCompactINR(value))}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
        <motion.div className={`h-full rounded-full ${color}`} animate={{ width: `${(value / max) * 100}%` }} transition={{ type: 'spring', stiffness: 140, damping: 22 }} />
      </div>
    </div>
  )
}
