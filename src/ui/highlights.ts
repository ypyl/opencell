export type HighlightRange = {
  /** Canonical name of a visible sheet. */
  sheet: string
  r1: number
  c1: number
  r2: number
  c2: number
}

const CELL_RANGE = /^\$?([A-Z]+)\$?([1-9][0-9]*)(?::\$?([A-Z]+)\$?([1-9][0-9]*))?$/i

function columnNumber(letters: string): number {
  let value = 0
  for (const letter of letters.toUpperCase()) {
    const code = letter.charCodeAt(0) - 64
    if (code < 1 || code > 26) return Number.NaN
    value = value * 26 + code
    if (!Number.isSafeInteger(value)) return Number.NaN
  }
  return value
}

function rowNumber(digits: string): number {
  const value = Number(digits)
  return Number.isSafeInteger(value) && value > 0 ? value : Number.NaN
}

/** Parse one sheet-qualified A1 reference, or return null when it is invalid. */
export function parseHighlight(input: unknown): HighlightRange | null {
  if (typeof input !== 'string') return null
  const separator = input.lastIndexOf('!')
  if (separator <= 0 || separator === input.length - 1) return null

  const rawSheet = input.slice(0, separator).trim()
  if (!rawSheet) return null

  let sheet: string
  if (rawSheet.startsWith("'")) {
    if (!rawSheet.endsWith("'") || rawSheet.length < 3) return null
    sheet = rawSheet.slice(1, -1).replace(/''/g, "'")
  } else {
    sheet = rawSheet
  }
  if (!sheet) return null

  const match = CELL_RANGE.exec(input.slice(separator + 1).trim())
  if (!match) return null

  const c1 = columnNumber(match[1])
  const r1 = rowNumber(match[2])
  const c2 = match[3] ? columnNumber(match[3]) : c1
  const r2 = match[4] ? rowNumber(match[4]) : r1
  if (![c1, r1, c2, r2].every(Number.isSafeInteger)) return null

  return {
    sheet,
    r1: Math.min(r1, r2),
    c1: Math.min(c1, c2),
    r2: Math.max(r1, r2),
    c2: Math.max(c1, c2),
  }
}

export type ResolvedHighlights = {
  bySheet: Map<string, HighlightRange[]>
  first: HighlightRange | null
}

/**
 * Resolve sheet-qualified references against the visible sheets. Entries for
 * unknown or hidden sheets are ignored; ranges are clipped to the sheet's used
 * bounds. Rectangles stay compact; cells are tested against them only when drawn.
 */
export function resolveHighlights(
  highlights: string[] | undefined,
  sheets: { name: string; rowCount: number; columnCount: number }[],
): ResolvedHighlights {
  const lookup = new Map(sheets.map((sheet) => [sheet.name.toLowerCase(), sheet]))
  const bySheet = new Map<string, HighlightRange[]>()
  let first: HighlightRange | null = null

  const inputs = Array.isArray(highlights) ? highlights : []
  for (const raw of inputs) {
    const parsed = parseHighlight(raw)
    if (!parsed) continue
    const target = lookup.get(parsed.sheet.toLowerCase())
    if (!target) continue

    const clipped: HighlightRange = {
      sheet: target.name,
      r1: Math.max(1, parsed.r1),
      c1: Math.max(1, parsed.c1),
      r2: Math.min(target.rowCount, parsed.r2),
      c2: Math.min(target.columnCount, parsed.c2),
    }
    if (clipped.r1 > clipped.r2 || clipped.c1 > clipped.c2) continue

    const list = bySheet.get(target.name)
    if (list) list.push(clipped)
    else bySheet.set(target.name, [clipped])
    if (!first) first = clipped
  }

  return { bySheet, first }
}
