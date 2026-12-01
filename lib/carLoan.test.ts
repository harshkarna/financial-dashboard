import { describe, expect, it } from 'vitest'
import { CarLoanScheduleRow, comparePrepayVsInvest, parseCarLoanSheet, serialToISO, simulatePrepayment } from './carLoan'

/** The sheet's own schedule for ₹20L @ 7.9%, ₹31,072 EMI, first EMI 13-Dec-2026, no prepayments. */
function sheetSchedule(): CarLoanScheduleRow[] {
  const rows: CarLoanScheduleRow[] = []
  let b = 2_000_000
  for (let n = 1; b > 0; n++) {
    const interest = Math.round((b * 0.079) / 12)
    const principal = b - (31072 - interest) < 31072 / 10 ? b : 31072 - interest
    const idx = 2026 * 12 + 11 + (n - 1)
    const date = `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}-13`
    rows.push({ n, date, rate: 0.079, emi: 31072, opening: b, interest, principal, prepayment: 0, closing: b - principal, noPrepayOpening: b })
    b -= principal
  }
  return rows
}

describe('simulatePrepayment', () => {
  const schedule = sheetSchedule()

  it('matches the sheet when nothing extra is prepaid', () => {
    expect(schedule).toHaveLength(84)
    const r = simulatePrepayment(schedule, { amount: 0, startN: 1, repeatYearly: false })!
    expect(r.closesOn).toBe('2033-11-13')
    expect(r.monthsSaved).toBe(0)
    expect(r.interestSaved).toBe(0)
    expect(r.totalInterest).toBe(610147)
  })

  it('shortens the loan with a one-off lump sum', () => {
    const r = simulatePrepayment(schedule, { amount: 500_000, startN: 12, repeatYearly: false })!
    expect(r.monthsSaved).toBeGreaterThan(18)
    expect(r.interestSaved).toBeGreaterThan(150_000)
    expect(r.totalPrepaid).toBe(500_000)
  })

  it('matches the earlier plan: ₹5L every 12 months closes in ~3 years', () => {
    const r = simulatePrepayment(schedule, { amount: 500_000, startN: 12, repeatYearly: true })!
    expect(r.closesOn).toBe('2029-11-13')
    expect(r.totalInterest).toBeLessThan(280_000)
  })

  it('returns null for an EMI that is not in the schedule', () => {
    expect(simulatePrepayment(schedule, { amount: 1, startN: 999, repeatYearly: false })).toBeNull()
  })
})

describe('comparePrepayVsInvest', () => {
  it('prepaying wins when the after-tax return is below the loan rate', () => {
    const r = comparePrepayVsInvest(100_000, 0.079, 0.07, 60)
    expect(r.winner).toBe('prepay')
  })
  it('investing wins at a high expected return, after LTCG', () => {
    const r = comparePrepayVsInvest(100_000, 0.079, 0.14, 60)
    expect(r.winner).toBe('invest')
    expect(r.investPostTaxRate).toBeLessThan(0.14)
    expect(r.investPostTaxRate).toBeGreaterThan(0.12)
  })
})

const header = ['#', 'EMI date', 'Rate', 'EMI', 'Opening balance', 'Interest', 'Principal', 'Prepayment (enter)', 'Bank balance (optional)', 'Closing balance', '', 'No-prepay balance', 'No-prepay interest']

const rows = [
  ['Car Loan - Union Bank of India (Mahindra XEV 9S, Union Vehicle Loan)'],
  ['Yellow cells are inputs.'],
  ['LOAN', '', '', 'SUMMARY'],
  ['Loan amount', 2000000, '', 'Outstanding today', 1982095],
  ['Interest rate (annual, floating EBLR)', 0.079, '', 'Next EMI date', 46400],
  ['Tenure (months)', 84, '', 'EMIs remaining', 83],
  ['EMI (sanction letter)', 31072, '', 'Loan closes on', 48896],
  ['EMI check (PMT formula)', 31073, '', 'Total prepayments', 0],
  ['Disbursement date', 46341, '', 'Interest paid so far', 13167],
  ['First EMI date', 46369, '', 'Total interest (with your prepayments)', 610147],
  ['', '', '', 'Total interest (no prepayment)', 610147],
  ['VEHICLE', '', '', 'Interest saved by prepaying', 0],
  ['Ex-showroom price', 3070001, '', 'Vehicle value today', 3028704],
  ['Purchase date', 46341, '', 'Equity in car (value - loan)', 1046609],
  ['Depreciation per year', 0.15],
  ['On-road price (sanction letter)', 3206700],
  ['Own contribution / margin (booking + down payment)', 1206700],
  [],
  header,
  [1, 46369, 0.079, 31072, 2000000, 13167, 17905, '', '', 1982095, '', 2000000, 13167],
  [2, 46400, 0.079, 31072, 1982095, 13049, 18023, '', '', 1964072, '', 1982095, 13049],
  [3, 46431, 0.079, 31072, 0, 0, 0, '', '', 0, '', 0, 0],
]

describe('serialToISO', () => {
  it('converts Google Sheets date serials', () => {
    expect(serialToISO(46369)).toBe('2026-12-13')
    expect(serialToISO(48896)).toBe('2033-11-13')
    expect(serialToISO('Closed')).toBeNull()
  })
})

describe('parseCarLoanSheet', () => {
  it('reads inputs, summary and the active schedule', () => {
    const data = parseCarLoanSheet(rows)!
    expect(data.loan).toEqual({
      amount: 2000000,
      rate: 0.079,
      tenureMonths: 84,
      emi: 31072,
      disbursementDate: '2026-11-15',
      firstEmiDate: '2026-12-13',
    })
    expect(data.vehicle.exShowroom).toBe(3070001)
    expect(data.vehicle.ownContribution).toBe(1206700)
    expect(data.summary.outstanding).toBe(1982095)
    expect(data.summary.principalPaid).toBe(17905)
    expect(data.summary.paidPercent).toBeCloseTo(0.895, 3)
    expect(data.summary.nextEmiDate).toBe('2027-01-13')
    expect(data.summary.closesOn).toBe('2033-11-13')
    expect(data.summary.totalInterestNoPrepay).toBe(610147)
    expect(data.summary.equity).toBe(1046609)
    expect(data.schedule.map(s => s.n)).toEqual([1, 2])
  })

  it('returns null when the tab is missing or not in the expected layout', () => {
    expect(parseCarLoanSheet([])).toBeNull()
    expect(parseCarLoanSheet([['Loan amount', 1]])).toBeNull()
  })
})
