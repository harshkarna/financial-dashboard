import { describe, expect, it } from 'vitest'
import { parseSheetMonthHeader } from './sheetMonths'

describe('parseSheetMonthHeader', () => {
  it.each([
    ['Oct-26', 'Oct 2026', 10, 2026],
    ['July-25', 'Jul 2025', 7, 2025],
    ['Sept-2027', 'Sep 2027', 9, 2027],
    ['jan 28', 'Jan 2028', 1, 2028],
    [' Nov-26 ', 'Nov 2026', 11, 2026],
  ])('parses %s', (header, label, month, year) => {
    expect(parseSheetMonthHeader(header)).toEqual({ label, month, year })
  })

  it.each(['', 'Category', '#', 'Total', 'Foo-26', '26-Oct', undefined, null])('rejects %s', header => {
    expect(parseSheetMonthHeader(header)).toBeNull()
  })
})
