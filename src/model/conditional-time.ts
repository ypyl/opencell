export type TimePeriod =
  | 'today'
  | 'yesterday'
  | 'tomorrow'
  | 'last7Days'
  | 'lastWeek'
  | 'thisWeek'
  | 'nextWeek'
  | 'lastMonth'
  | 'thisMonth'
  | 'nextMonth'

const PERIODS = new Set<string>([
  'today',
  'yesterday',
  'tomorrow',
  'last7Days',
  'lastWeek',
  'thisWeek',
  'nextWeek',
  'lastMonth',
  'thisMonth',
  'nextMonth',
])

const DAY_MS = 86_400_000

export function isTimePeriod(value: string | null | undefined): value is TimePeriod {
  return value !== null && value !== undefined && PERIODS.has(value)
}

function serialFor(ms: number, date1904: boolean): number {
  if (date1904) {
    return Math.round((ms - Date.UTC(1904, 0, 1)) / DAY_MS)
  }
  const serial = Math.round((ms - Date.UTC(1899, 11, 30)) / DAY_MS)
  return ms < Date.UTC(1900, 2, 1) ? serial - 1 : serial
}

/** The inclusive start and exclusive end date serial for a named period. */
export function resolveTimePeriod(
  period: TimePeriod,
  date1904: boolean,
  now: Date = new Date(),
): { from: number; to: number } | null {
  const year = now.getFullYear()
  const month = now.getMonth()
  const today = Date.UTC(year, month, now.getDate())
  const dayOfWeek = new Date(today).getUTCDay()
  const weekStart = today - dayOfWeek * DAY_MS
  const monthStart = Date.UTC(year, month, 1)
  const nextMonthStart = Date.UTC(year, month + 1, 1)

  let from: number
  let to: number
  switch (period) {
    case 'today':
      from = today
      to = today + DAY_MS
      break
    case 'yesterday':
      from = today - DAY_MS
      to = today
      break
    case 'tomorrow':
      from = today + DAY_MS
      to = today + 2 * DAY_MS
      break
    case 'last7Days':
      from = today - 6 * DAY_MS
      to = today + DAY_MS
      break
    case 'thisWeek':
      from = weekStart
      to = weekStart + 7 * DAY_MS
      break
    case 'lastWeek':
      from = weekStart - 7 * DAY_MS
      to = weekStart
      break
    case 'nextWeek':
      from = weekStart + 7 * DAY_MS
      to = weekStart + 14 * DAY_MS
      break
    case 'thisMonth':
      from = monthStart
      to = nextMonthStart
      break
    case 'lastMonth':
      from = Date.UTC(year, month - 1, 1)
      to = monthStart
      break
    case 'nextMonth':
      from = nextMonthStart
      to = Date.UTC(year, month + 2, 1)
      break
    default:
      return null
  }
  return { from: serialFor(from, date1904), to: serialFor(to, date1904) }
}
