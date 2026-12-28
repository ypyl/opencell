import { describe, expect, it } from 'vitest'
import { resolveTimePeriod, type TimePeriod } from './conditional-time'

const DAY_MS = 86_400_000
const now = new Date(2026, 0, 15, 12, 0, 0)

function serial(year: number, month: number, day: number, date1904 = false): number {
  const epoch = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30)
  const value = Math.round((Date.UTC(year, month - 1, day) - epoch) / DAY_MS)
  return date1904 ? value : Date.UTC(year, month - 1, day) < Date.UTC(1900, 2, 1) ? value - 1 : value
}

const period = (name: TimePeriod, date1904 = false) =>
  resolveTimePeriod(name, date1904, now)

describe('a conditional time period', () => {
  it('resolves day and last-seven-day periods', () => {
    expect(period('today')).toEqual({
      from: serial(2026, 1, 15),
      to: serial(2026, 1, 16),
    })
    expect(period('yesterday')).toEqual({
      from: serial(2026, 1, 14),
      to: serial(2026, 1, 15),
    })
    expect(period('tomorrow')).toEqual({
      from: serial(2026, 1, 16),
      to: serial(2026, 1, 17),
    })
    expect(period('last7Days')).toEqual({
      from: serial(2026, 1, 9),
      to: serial(2026, 1, 16),
    })
  })

  it('resolves weeks starting on Sunday', () => {
    expect(period('thisWeek')).toEqual({
      from: serial(2026, 1, 11),
      to: serial(2026, 1, 18),
    })
    expect(period('lastWeek')).toEqual({
      from: serial(2026, 1, 4),
      to: serial(2026, 1, 11),
    })
    expect(period('nextWeek')).toEqual({
      from: serial(2026, 1, 18),
      to: serial(2026, 1, 25),
    })
  })

  it('resolves months', () => {
    expect(period('thisMonth')).toEqual({
      from: serial(2026, 1, 1),
      to: serial(2026, 2, 1),
    })
    expect(period('lastMonth')).toEqual({
      from: serial(2025, 12, 1),
      to: serial(2026, 1, 1),
    })
    expect(period('nextMonth')).toEqual({
      from: serial(2026, 2, 1),
      to: serial(2026, 3, 1),
    })
  })

  it('uses the 1904 date system when the workbook asks', () => {
    expect(period('today', true)).toEqual({
      from: serial(2026, 1, 15, true),
      to: serial(2026, 1, 16, true),
    })
  })

  it('rejects a period it does not know', () => {
    expect(resolveTimePeriod('someday' as TimePeriod, false, now)).toBeNull()
  })
})
