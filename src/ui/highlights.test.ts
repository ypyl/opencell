import { describe, expect, it } from 'vitest'
import { parseHighlight, resolveHighlights } from './highlights'

describe('parsing a sheet-qualified highlight', () => {
  it('parses a single cell and a range on a named sheet', () => {
    expect(parseHighlight('Sheet1!B3')).toEqual({ sheet: 'Sheet1', r1: 3, c1: 2, r2: 3, c2: 2 })
    expect(parseHighlight('Sheet1!A1:B2')).toEqual({ sheet: 'Sheet1', r1: 1, c1: 1, r2: 2, c2: 2 })
  })

  it('accepts a quoted sheet name with spaces and escaped quotes', () => {
    expect(parseHighlight("'My Sheet'!$B$3:D6")).toEqual({
      sheet: 'My Sheet',
      r1: 3,
      c1: 2,
      r2: 6,
      c2: 4,
    })
    expect(parseHighlight("'O''Brien'!A1")).toMatchObject({ sheet: "O'Brien", r1: 1, c1: 1 })
    expect(parseHighlight("'Q1!Forecast'!C5")).toEqual({
      sheet: 'Q1!Forecast',
      r1: 5,
      c1: 3,
      r2: 5,
      c2: 3,
    })
  })

  it('normalizes reversed corners', () => {
    expect(parseHighlight('Sheet1!B6:A3')).toEqual({ sheet: 'Sheet1', r1: 3, c1: 1, r2: 6, c2: 2 })
  })

  it('rejects malformed and unqualified references', () => {
    for (const bad of [
      'A1:A2',
      'Sheet1!',
      '!A1',
      'Sheet1!A0',
      'Sheet1!A1:',
      'Sheet1!A',
      'Sheet1!1:2',
      'Sheet1!A1:2',
      "'Sheet1!A1",
      'Sheet1!A1:B999999999999999999999999',
      '',
    ]) {
      expect(parseHighlight(bad), bad).toBeNull()
    }
    expect(parseHighlight(null)).toBeNull()
    expect(parseHighlight(42)).toBeNull()
  })
})

describe('resolving highlights against visible sheets', () => {
  const sheets = [
    { name: 'First', rowCount: 10, columnCount: 5 },
    { name: 'My Sheet', rowCount: 4, columnCount: 3 },
  ]

  it('matches sheet names without case and clips ranges to the sheet', () => {
    const resolved = resolveHighlights(
      ['first!C4:Z99', "'My Sheet'!A1:B3", "'My Sheet'!C4"],
      sheets,
    )

    expect(resolved.first).toEqual({ sheet: 'First', r1: 4, c1: 3, r2: 10, c2: 5 })
    expect(resolved.bySheet.get('First')).toEqual([{ sheet: 'First', r1: 4, c1: 3, r2: 10, c2: 5 }])
    expect(resolved.bySheet.get('My Sheet')).toEqual([
      { sheet: 'My Sheet', r1: 1, c1: 1, r2: 3, c2: 2 },
      { sheet: 'My Sheet', r1: 4, c1: 3, r2: 4, c2: 3 },
    ])
  })

  it('ignores unknown, unqualified and out-of-bounds entries and keeps order', () => {
    const resolved = resolveHighlights(
      ['A1:A2', 'Missing!A1', 'First!Z99', 'Second!B2', "First!'"],
      sheets,
    )

    expect(resolved.first).toBeNull()
    expect(resolved.bySheet.size).toBe(0)

    const later = resolveHighlights(['Missing!A1', 'My Sheet!B2', 'First!A1'], sheets)
    expect(later.first).toEqual({ sheet: 'My Sheet', r1: 2, c1: 2, r2: 2, c2: 2 })
  })
})
