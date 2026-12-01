import { describe, expect, it } from 'vitest'
import { HistoryPoint, addMonthsToLabel, milestoneAcceleration, milestoneEtas } from './netWorth'

const point = (month: string, netWorth: number): HistoryPoint => ({ month, netWorth, totalAssets: netWorth, totalLiabilities: 0 })

describe('addMonthsToLabel', () => {
  it('rolls over year boundaries', () => {
    expect(addMonthsToLabel('Oct 2026', 3)).toBe('Jan 2027')
    expect(addMonthsToLabel('Dec 2026', 1)).toBe('Jan 2027')
    expect(addMonthsToLabel('Jan 2027', 24)).toBe('Jan 2029')
    expect(addMonthsToLabel('nope', 1)).toBeNull()
  })
})

describe('milestoneEtas', () => {
  // 13 months, +10L every month, ending at 1.8 Cr in Oct 2026.
  const months = ['Oct 2025', 'Nov 2025', 'Dec 2025', 'Jan 2026', 'Feb 2026', 'Mar 2026', 'Apr 2026', 'May 2026', 'Jun 2026', 'Jul 2026', 'Aug 2026', 'Sep 2026', 'Oct 2026']
  const steady = months.map((m, i) => point(m, 6_000_000 + i * 1_000_000))

  it('extrapolates the 12-month pace to the next milestones', () => {
    const [two, three] = milestoneEtas(steady)
    expect(two.milestone.label).toBe('2 Crore')
    expect(two.monthsAway).toBe(2)
    expect(two.etaMonth).toBe('Dec 2026')
    expect(two.pacePerMonth).toBe(1_000_000)
    expect(three.milestone.label).toBe('3 Crore')
    expect(three.etaMonth).toBe('Oct 2027')
  })

  it('returns nothing when net worth is flat or falling', () => {
    const falling = months.map((m, i) => point(m, 9_000_000 - i * 100_000))
    expect(milestoneEtas(falling)).toEqual([])
  })

  it('needs a few months of history', () => {
    expect(milestoneEtas(steady.slice(0, 2))).toEqual([])
  })
})

describe('milestoneAcceleration', () => {
  const months = ['Oct 2025', 'Nov 2025', 'Dec 2025', 'Jan 2026', 'Feb 2026', 'Mar 2026', 'Apr 2026', 'May 2026', 'Jun 2026', 'Jul 2026', 'Aug 2026', 'Sep 2026', 'Oct 2026']

  it('mirrors the real sheet: 18.4L to 2 Cr at ~7.4L/month', () => {
    // 4.1 Cr -> 1.8158 Cr style history: +7.375L/month, ending at 1,81,58,262.
    const end = 18_158_262
    const history = months.map((m, i) => point(m, end - (12 - i) * 737_500))
    const r = milestoneAcceleration(history)!
    expect(milestoneEtas(history)[0].monthsAway).toBe(3)
    expect(r.monthly).toEqual({ extra: 200_000, monthsSaved: 1, etaMonth: 'Dec 2026' })
    expect(r.lumpSum).toEqual({ amount: 370_000, etaMonth: 'Dec 2026' })
  })

  it('returns null when the milestone is already next month', () => {
    const history = months.map((m, i) => point(m, 19_900_000 - (12 - i) * 500_000))
    expect(milestoneAcceleration(history)).toBeNull()
  })
})
