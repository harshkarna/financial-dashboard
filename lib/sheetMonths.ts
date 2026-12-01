const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Sheet range covering every month column the Net Worth tab can grow into. */
export const NET_WORTH_RANGE = 'Net Worth!A:ZZ'

/**
 * Parse a Net Worth header like "Oct-26", "July-26", "Sept-2026" or "Jan 27"
 * into a display label ("Jul 2026") and month/year numbers.
 */
export function parseSheetMonthHeader(header: unknown): { label: string; month: number; year: number } | null {
  const text = header?.toString().trim()
  if (!text) return null
  const match = text.match(/^([A-Za-z]+)[\s\-/]+(\d{2}|\d{4})$/)
  if (!match) return null
  const index = MONTHS.findIndex(m => m.toLowerCase() === match[1].slice(0, 3).toLowerCase())
  if (index === -1) return null
  const year = match[2].length === 2 ? 2000 + parseInt(match[2], 10) : parseInt(match[2], 10)
  return { label: `${MONTHS[index]} ${year}`, month: index + 1, year }
}
