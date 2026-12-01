/**
 * Car loan domain logic: parses the "Car Loan" tab (loan inputs, summary
 * block and repayment schedule) into a typed payload for the dashboard.
 */

export const CAR_LOAN_RANGE = "'Car Loan'!A1:M200"

export const CAR = {
  name: 'Mahindra XEV 9S',
  variant: 'Pack Three Above · 79 kWh',
  color: 'Ruby Velvet',
  image: '/cars/xev9s-ruby-velvet.png',
  lender: 'Union Bank of India',
}

export interface CarLoanScheduleRow {
  n: number
  date: string
  rate: number
  emi: number
  opening: number
  interest: number
  principal: number
  prepayment: number
  closing: number
  noPrepayOpening: number
}

export interface CarLoanData {
  loan: {
    amount: number
    rate: number
    tenureMonths: number
    emi: number
    disbursementDate: string | null
    firstEmiDate: string | null
  }
  vehicle: {
    exShowroom: number
    onRoad: number
    ownContribution: number
    purchaseDate: string | null
    depreciationRate: number
    valueToday: number
  }
  summary: {
    outstanding: number
    principalPaid: number
    paidPercent: number
    nextEmiDate: string | null
    emisRemaining: number
    closesOn: string | null
    originalCloseDate: string | null
    totalPrepaid: number
    interestPaid: number
    totalInterest: number
    totalInterestNoPrepay: number
    interestSaved: number
    equity: number
  }
  schedule: CarLoanScheduleRow[]
}

export interface PrepaymentPlan {
  amount: number
  /** EMI number (CarLoanScheduleRow.n) the lump sum is paid with. */
  startN: number
  repeatYearly: boolean
}

export interface PrepaymentResult {
  closesOn: string | null
  monthsSaved: number
  interestSaved: number
  totalInterest: number
  totalPrepaid: number
  /** Opening balance per EMI date under the plan, aligned with the schedule dates. */
  balances: { date: string; opening: number }[]
}

function addMonthsISO(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const idx = y * 12 + (m - 1) + months
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/**
 * Re-run the repayment schedule with an extra lump sum (optionally every 12
 * months), using the same rules as the sheet: interest = balance × rate / 12,
 * EMI fixed, final EMI sweeps a remainder under EMI/10, tenure shrinks.
 * Rows before `startN` are kept exactly as the sheet has them.
 */
export function simulatePrepayment(schedule: CarLoanScheduleRow[], plan: PrepaymentPlan): PrepaymentResult | null {
  const rows = schedule.filter(s => s.opening > 0)
  const start = rows.find(r => r.n === plan.startN)
  if (!start) return null

  const currentInterest = rows.reduce((s, r) => s + r.interest, 0)
  const currentClose = rows[rows.length - 1].date
  const balances: { date: string; opening: number }[] = []
  let totalInterest = rows.filter(r => r.n < plan.startN).reduce((s, r) => s + r.interest, 0)
  let totalPrepaid = rows.filter(r => r.n < plan.startN).reduce((s, r) => s + r.prepayment, 0)
  let balance = start.opening
  let closesOn: string | null = null
  const last = rows[rows.length - 1]

  for (let i = 0; balance > 0 && i < 600; i++) {
    const n = plan.startN + i
    const row = rows.find(r => r.n === n)
    const date = row?.date ?? addMonthsISO(last.date, n - last.n)
    const rate = row?.rate ?? last.rate
    const emi = row?.emi ?? last.emi
    balances.push({ date, opening: balance })
    closesOn = date

    const interest = Math.round((balance * rate) / 12)
    const principal = balance - (emi - interest) < emi / 10 ? balance : emi - interest
    const extra = plan.amount > 0 && (i === 0 || (plan.repeatYearly && i % 12 === 0)) ? plan.amount : 0
    const prepay = Math.min((row?.prepayment ?? 0) + extra, Math.max(0, balance - principal))
    totalInterest += interest
    totalPrepaid += prepay
    balance = Math.max(0, balance - principal - prepay)
  }

  const [cy, cm] = currentClose.split('-').map(Number)
  const [ny, nm] = (closesOn ?? currentClose).split('-').map(Number)
  return {
    closesOn,
    monthsSaved: (cy - ny) * 12 + (cm - nm),
    interestSaved: Math.max(0, currentInterest - totalInterest),
    totalInterest,
    totalPrepaid,
    balances,
  }
}

export interface PrepayVsInvest {
  years: number
  prepayValue: number
  investValue: number
  investPostTaxRate: number
  winner: 'prepay' | 'invest'
  difference: number
}

/** Equity long-term capital gains tax rate (India, FY 2026-27). */
export const LTCG_RATE = 0.125

/**
 * Compare putting `amount` into the loan (a guaranteed return equal to the
 * loan rate, since car-loan interest isn't tax deductible) against investing
 * it at `annualReturn` for the same horizon, taxing the gain at LTCG.
 */
export function comparePrepayVsInvest(amount: number, loanRate: number, annualReturn: number, months: number): PrepayVsInvest {
  const years = Math.max(months, 1) / 12
  const prepayValue = amount * Math.pow(1 + loanRate / 12, Math.max(months, 1))
  const gross = amount * Math.pow(1 + annualReturn, years)
  const investValue = amount + (gross - amount) * (1 - LTCG_RATE)
  const investPostTaxRate = Math.pow(investValue / amount, 1 / years) - 1
  return {
    years,
    prepayValue,
    investValue,
    investPostTaxRate,
    winner: investValue > prepayValue ? 'invest' : 'prepay',
    difference: Math.abs(investValue - prepayValue),
  }
}

type Cell = string | number | boolean | null | undefined

const num = (v: Cell): number => (typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[₹,%\s]/g, '')) || 0)

/** Google Sheets date serial (days since 1899-12-30) to ISO date. */
export function serialToISO(v: Cell): string | null {
  if (typeof v !== 'number' || v < 20000) return null
  const ms = Date.UTC(1899, 11, 30) + Math.round(v) * 86_400_000
  return new Date(ms).toISOString().slice(0, 10)
}

function labelMap(rows: Cell[][], labelCol: number, valueCol: number, maxRow: number) {
  const map = new Map<string, Cell>()
  for (let i = 0; i < Math.min(rows.length, maxRow); i++) {
    const label = rows[i]?.[labelCol]
    if (typeof label === 'string' && label.trim()) map.set(label.trim().toLowerCase(), rows[i]?.[valueCol])
  }
  return (prefix: string): Cell => {
    const key = prefix.toLowerCase()
    for (const [k, v] of Array.from(map.entries())) if (k.startsWith(key)) return v
    return undefined
  }
}

/** Parse UNFORMATTED_VALUE rows of the Car Loan tab. Returns null if the tab isn't laid out as expected. */
export function parseCarLoanSheet(rows: Cell[][]): CarLoanData | null {
  const headerIdx = rows.findIndex(r => r?.[0] === '#' && String(r?.[1] ?? '').toLowerCase().includes('emi date'))
  if (headerIdx === -1) return null

  const input = labelMap(rows, 0, 1, headerIdx)
  const summary = labelMap(rows, 3, 4, headerIdx)

  const schedule: CarLoanScheduleRow[] = []
  for (const r of rows.slice(headerIdx + 1)) {
    const n = num(r?.[0])
    const date = serialToISO(r?.[1])
    if (!n || !date) continue
    schedule.push({
      n,
      date,
      rate: num(r[2]),
      emi: num(r[3]),
      opening: num(r[4]),
      interest: num(r[5]),
      principal: num(r[6]),
      prepayment: num(r[7]),
      closing: num(r[9]),
      noPrepayOpening: num(r[11]),
    })
  }

  const amount = num(input('loan amount'))
  const outstanding = num(summary('outstanding today'))
  const principalPaid = Math.max(0, amount - outstanding)
  const active = schedule.filter(s => s.opening > 0)
  const nextEmi = summary('next emi date')

  return {
    loan: {
      amount,
      rate: num(input('interest rate')),
      tenureMonths: num(input('tenure')),
      emi: num(input('emi (sanction')) || num(input('emi')),
      disbursementDate: serialToISO(input('disbursement date')),
      firstEmiDate: serialToISO(input('first emi date')),
    },
    vehicle: {
      exShowroom: num(input('ex-showroom')),
      onRoad: num(input('on-road')),
      ownContribution: num(input('own contribution')),
      purchaseDate: serialToISO(input('purchase date')),
      depreciationRate: num(input('depreciation')),
      valueToday: num(summary('vehicle value today')),
    },
    summary: {
      outstanding,
      principalPaid,
      paidPercent: amount > 0 ? (principalPaid / amount) * 100 : 0,
      nextEmiDate: serialToISO(nextEmi),
      emisRemaining: num(summary('emis remaining')),
      closesOn: serialToISO(summary('loan closes on')) ?? active[active.length - 1]?.date ?? null,
      originalCloseDate: schedule.filter(s => s.noPrepayOpening > 0).pop()?.date ?? null,
      totalPrepaid: num(summary('total prepayments')),
      interestPaid: num(summary('interest paid so far')),
      totalInterest: num(summary('total interest (with')),
      totalInterestNoPrepay: num(summary('total interest (no')),
      interestSaved: num(summary('interest saved')),
      equity: num(summary('equity in car')),
    },
    schedule: schedule.filter(s => s.opening > 0 || s.noPrepayOpening > 0),
  }
}
